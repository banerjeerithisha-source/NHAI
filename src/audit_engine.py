import os
import re
import glob
import json
import pandas as pd
import fitz  # PyMuPDF
from typing import List, Dict, Tuple, Optional
from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import BaseModel, ValidationError
from src.schemas import AuditObservation, EvidenceRef

load_dotenv()

IGNORED_EXTENSIONS = {".zip", ".rar", ".7z", ".tar", ".gz", ".ds_store"}


def find_file(base_dir: str, pattern: str) -> Optional[str]:
    matches = [
        p for p in glob.glob(os.path.join(base_dir, "**", pattern), recursive=True)
        if os.path.isfile(p) and not os.path.basename(p).startswith("~$")
    ]
    return sorted(matches)[0] if matches else None


def parse_chainage(text: str) -> List[Tuple[str, float]]:
    """Extracts chainages like 12+450 or 12+450.5 -> (raw, km_float)."""
    found = []
    for m in re.finditer(r"\b(\d{1,3})\s*\+\s*(\d{3}(?:\.\d+)?)\b", text):
        km = float(m.group(1)) + float(m.group(2)) / 1000.0
        found.append((m.group(0), round(km, 4)))
    return found


def make_unique_columns(raw_cols) -> List[str]:
    seen = {}
    unique = []
    for idx, c in enumerate(raw_cols):
        name = str(c).strip() if pd.notna(c) and str(c).strip() else f"Col_{idx}"
        if name in seen:
            seen[name] += 1
            unique.append(f"{name}_{seen[name]}")
        else:
            seen[name] = 0
            unique.append(name)
    return unique


def safe_row_text(row_series) -> str:
    return " ".join(str(v).lower() for v in row_series.tolist() if pd.notna(v))


def _sanitize_error_message(err: Exception) -> str:
    """Removes potential API keys or bearer tokens from exception strings."""
    msg = str(err)
    msg = re.sub(r"AIza[0-9A-Za-z\-_]{20,}", "[REDACTED_KEY]", msg)
    msg = re.sub(r"(?i)(api[_-]?key|token|bearer)\s*[:=]\s*\S+", r"\1=[REDACTED]", msg)
    return msg[:220]


def _classify_gemini_error(err: Exception) -> Tuple[str, str]:
    """Maps Gemini/network/schema exceptions to a clear title and guidance."""
    raw = str(err).lower()
    if isinstance(err, (ValidationError, json.JSONDecodeError)):
        return (
            "AI Response Parsing / Schema Validation Failed",
            "Model returned output that did not match the required evidence schema. Retry the audit."
        )
    if isinstance(err, TimeoutError) or "timeout" in raw or "timed out" in raw:
        return (
            "Gemini API Request Timed Out",
            "The AI service timed out before returning a response. Check network stability and retry."
        )
    if "429" in raw or "resource_exhausted" in raw or "rate limit" in raw or "quota" in raw:
        return (
            "Gemini API Rate Limit / Quota Exceeded",
            "API rate limit or quota was reached. Wait briefly or check your billing/quota settings, then retry."
        )
    if "401" in raw or "403" in raw or "api_key_invalid" in raw or "invalid api key" in raw or "permission" in raw:
        return (
            "Gemini API Authentication Failed",
            "Verify that GEMINI_API_KEY in `.env` is valid and has access to the configured model, then retry."
        )
    if isinstance(err, ConnectionError) or "connection" in raw or "dns" in raw or "network" in raw:
        return (
            "Network Failure Reaching Gemini API",
            "Unable to reach the Gemini endpoint. Verify internet connectivity and retry."
        )
    return (
        "Gemini AI Execution Failed",
        "An unexpected error occurred during AI execution. Deterministic findings remain valid; retry when ready."
    )


# ---------------------------------------------------------
# 1. GEOMETRIC DESIGN VALIDATOR (Curve Reports Excel)
# ---------------------------------------------------------
def audit_curve_report(base_dir: str) -> List[AuditObservation]:
    obs: List[AuditObservation] = []
    path = find_file(base_dir, "*Curve Report*.xlsx")
    if not path:
        return obs
    doc_name = os.path.basename(path)
    xl = pd.ExcelFile(path)
    idx = 1

    for sheet in xl.sheet_names:
        # header=None preserves exact 0-based worksheet row index (Excel row = index + 1)
        raw_df = xl.parse(sheet, header=None)
        if raw_df.empty:
            continue

        header_idx = 0
        for i in range(min(15, len(raw_df))):
            row_str = safe_row_text(raw_df.iloc[i])
            if "radius" in row_str or "chainage" in row_str or "hip" in row_str:
                header_idx = i
                break

        df = raw_df.iloc[header_idx + 1:].copy()
        df.columns = make_unique_columns(raw_df.iloc[header_idx].tolist())
        # Do NOT reset_index: original index + 1 is the exact 1-based Excel row number

        rad_col = next((c for c in df.columns if "radius" in c.lower() or c.lower() == "r"), None)
        se_col = next((c for c in df.columns if "super" in c.lower() or "e(%)" in c.lower()), None)
        ch_col = next((c for c in df.columns if "chainage" in c.lower() or "hip" in c.lower()), None)

        if rad_col:
            for orig_idx, row in df.iterrows():
                excel_row = int(orig_idx) + 1
                val = pd.to_numeric(row.get(rad_col), errors="coerce")
                if pd.notna(val) and 0 < val < 230:
                    raw_ch = row.get(ch_col) if ch_col else None
                    ch_val = str(raw_ch).strip() if pd.notna(raw_ch) else f"Row {excel_row}"
                    sev = "Critical" if val < 150 else "Major"
                    obs.append(AuditObservation(
                        id=f"IRC-CURVE-{idx:03d}",
                        category="Technical Validation (IRC/MoRTH)",
                        severity=sev,
                        title=f"Sub-standard Horizontal Curve Radius ({val} m)",
                        description=f"Horizontal curve at {ch_val} has radius {val} m, below ruling minimum (230 m for 80 kmph / 360 m for 100 kmph).",
                        evidences=[EvidenceRef(
                            document_name=doc_name,
                            section_or_sheet=sheet,
                            page_or_row=f"Row {excel_row}",
                            extracted_value=f"{ch_val} | {rad_col}={val} m"
                        )],
                        code_clause="IRC:73-1980 Table 9 / IRC:SP:84-2019 Cl. 2.9.4",
                        suggested_action="Verify terrain classification and design speed; provide speed-restriction signage or realign curve."
                    ))
                    idx += 1

        if se_col:
            for orig_idx, row in df.iterrows():
                excel_row = int(orig_idx) + 1
                se = pd.to_numeric(row.get(se_col), errors="coerce")
                if pd.notna(se) and se > 7.0:
                    raw_ch = row.get(ch_col) if ch_col else None
                    ch_val = str(raw_ch).strip() if pd.notna(raw_ch) else f"Row {excel_row}"
                    obs.append(AuditObservation(
                        id=f"IRC-SE-{idx:03d}",
                        category="Technical Validation (IRC/MoRTH)",
                        severity="Major",
                        title=f"Superelevation Exceeds 7% Limit ({se}%)",
                        description=f"Superelevation of {se}% at {ch_val} exceeds the 7% maximum limit for plain/rolling terrain.",
                        evidences=[EvidenceRef(
                            document_name=doc_name,
                            section_or_sheet=sheet,
                            page_or_row=f"Row {excel_row}",
                            extracted_value=f"{ch_val} | {se_col}={se}%"
                        )],
                        code_clause="IRC:73-1980 Cl. 8.3 / IRC:SP:84-2019 Cl. 2.9.3",
                        suggested_action="Confirm if section lies in snow-free hilly terrain (max 10%) or revise curve radius to cap superelevation at 7%."
                    ))
                    idx += 1
    return obs


# ---------------------------------------------------------
# 2. BOQ & COST ESTIMATE ARITHMETIC AUDITOR
# ---------------------------------------------------------
def audit_cost_estimate(base_dir: str) -> List[AuditObservation]:
    obs: List[AuditObservation] = []
    path = find_file(base_dir, "*Cost Estimate*.xlsx")
    if not path:
        return obs
    doc_name = os.path.basename(path)
    xl = pd.ExcelFile(path)
    idx = 1

    for sheet in xl.sheet_names:
        # header=None preserves exact 0-based worksheet row index (Excel row = index + 1)
        raw_df = xl.parse(sheet, header=None)
        if raw_df.empty:
            continue

        header_idx = 0
        for i in range(min(15, len(raw_df))):
            row_str = safe_row_text(raw_df.iloc[i])
            if any(k in row_str for k in ["qty", "quantity"]) and "rate" in row_str:
                header_idx = i
                break

        df = raw_df.iloc[header_idx + 1:].copy()
        df.columns = make_unique_columns(raw_df.iloc[header_idx].tolist())

        cols = [str(c) for c in df.columns]
        qty_col = next((c for c in cols if "qty" in c.lower() or "quantity" in c.lower()), None)
        rate_col = next((c for c in cols if "rate" in c.lower()), None)
        amt_col = next((c for c in cols if "amount" in c.lower() or "cost" in c.lower()), None)
        desc_col = next((c for c in cols if "desc" in c.lower() or "item" in c.lower() or "particular" in c.lower()), None)

        if qty_col and rate_col and amt_col:
            seen_desc: Dict[str, int] = {}
            for orig_idx, row in df.iterrows():
                excel_row = int(orig_idx) + 1
                qty = pd.to_numeric(row.get(qty_col), errors="coerce")
                rate = pd.to_numeric(row.get(rate_col), errors="coerce")
                amt = pd.to_numeric(row.get(amt_col), errors="coerce")
                raw_desc = row.get(desc_col) if desc_col else None
                desc = str(raw_desc).strip() if pd.notna(raw_desc) else ""

                if not desc or desc.replace(".", "").isdigit():
                    continue
                if desc.lower().startswith(("total", "sub-total", "sub total", "grand total")):
                    continue

                if pd.notna(qty) and pd.notna(rate) and pd.notna(amt) and qty > 0 and rate > 0:
                    expected = qty * rate
                    if abs(expected - amt) > max(1.0, 0.01 * expected):
                        obs.append(AuditObservation(
                            id=f"BOQ-MATH-{idx:03d}",
                            category="BOQ & Cost Arithmetic",
                            severity="Critical",
                            title=f"BOQ Arithmetic Mismatch in '{sheet}'",
                            description=f"Qty ({qty:,.2f}) × Rate ({rate:,.2f}) = {expected:,.2f}, but reported Amount is {amt:,.2f} (Diff: {amt - expected:,.2f}).",
                            evidences=[EvidenceRef(
                                document_name=doc_name,
                                section_or_sheet=sheet,
                                page_or_row=f"Row {excel_row}",
                                extracted_value=f"{desc[:60]} | Qty={qty}, Rate={rate}, Amt={amt}"
                            )],
                            code_clause="NHAI DPR Appraisal Guidelines — Cost Estimate Verification",
                            suggested_action="Recalculate line-item formula and update BOQ summary total."
                        ))
                        idx += 1

                if len(desc) > 25:
                    key = desc.lower()
                    if key in seen_desc:
                        obs.append(AuditObservation(
                            id=f"BOQ-DUP-{idx:03d}",
                            category="BOQ & Cost Arithmetic",
                            severity="Minor",
                            title=f"Potential Duplicate BOQ Item in '{sheet}'",
                            description=f"Item description matches Row {seen_desc[key]}.",
                            evidences=[EvidenceRef(
                                document_name=doc_name,
                                section_or_sheet=sheet,
                                page_or_row=f"Row {excel_row} & Row {seen_desc[key]}",
                                extracted_value=desc[:100]
                            )],
                            code_clause="MoRTH Standard Data Book / BOQ Non-Duplication",
                            suggested_action="Verify whether this is a legitimate separate sub-head or a duplicated cost item."
                        ))
                        idx += 1
                    else:
                        seen_desc[key] = excel_row
    return obs


# ---------------------------------------------------------
# 3. TECHNICAL SCHEDULES & TCS CHAINAGE CONSISTENCY
# ---------------------------------------------------------
_EXPLICIT_RANGE_RE = re.compile(
    r"(?:from\s+)?(?:design\s+(?:chainage|ch\.?)\s*(?:km\.?\s*)?|from\s+(?:chainage|ch\.?)\s*(?:km\.?\s*)?|from\s+km\.?\s*)"
    r"(\d{1,3}\s*\+\s*\d{3}(?:\.\d+)?)"
    r"\s*(?:to|-|–)\s*(?:(?:design\s+)?(?:chainage|ch\.?)\s*)?(?:km\.?\s*)?"
    r"(\d{1,3}\s*\+\s*\d{3}(?:\.\d+)?)",
    re.IGNORECASE,
)
_CORRIDOR_CONTEXT_RE = re.compile(
    r"(design\s+chainage|project\s+(?:highway|stretch|length)|start\s+chainage|end\s+chainage|alignment)",
    re.IGNORECASE,
)
_INCIDENTAL_CONTEXT_RE = re.compile(
    r"(cross\s*road|intersecting|village\s+road|connecting\s+road|approach\s+road|minor\s+road|other\s+district\s+road|odr|vr\b|sh-\d+)",
    re.IGNORECASE,
)


def _ch_to_km(raw: str) -> float:
    parts = re.split(r"\s*\+\s*", raw.strip())
    return round(float(parts[0]) + float(parts[1]) / 1000.0, 4)


def get_chainage_spans(base_dir: str) -> List[Dict]:
    """
    Extracts project start/end chainage spans once per audit using PyMuPDF:
    1. Prioritizes explicit 'From Km X+XXX to Km Y+YYY' / design-chainage boundaries.
    2. Separates cross-road/incidental chainage mentions from corridor chainages.
    3. Records outliers and conflicting ranges without silently discarding them,
       flagging uncertain detections for human review.
    """
    targets = [
        find_file(base_dir, "*Schedule A*.pdf"),
        find_file(base_dir, "*Schedule B*.pdf"),
        find_file(base_dir, "*Schedule C*.pdf"),
        find_file(base_dir, "*TCS Schedule*.pdf"),
    ]
    spans: List[Dict] = []

    for path in [p for p in targets if p]:
        doc_name = os.path.basename(path)
        explicit_ranges = []       # (start_km, end_km, start_raw, end_raw, page)
        corridor_mentions = []     # (km, raw, page)
        incidental_mentions = []   # (km, raw, page)
        general_mentions = []      # (km, raw, page)

        doc = fitz.open(path)
        try:
            for p_num in range(1, len(doc) + 1):
                txt = doc[p_num - 1].get_text("text") or ""
                flat_txt = re.sub(r"\s+", " ", txt)
                for m in _EXPLICIT_RANGE_RE.finditer(flat_txt):
                    s_raw, e_raw = m.group(1), m.group(2)
                    s_km, e_km = _ch_to_km(s_raw), _ch_to_km(e_raw)
                    if e_km > s_km:
                        explicit_ranges.append((s_km, e_km, s_raw, e_raw, p_num))
                for line in txt.splitlines():
                    line_clean = line.strip()
                    if not line_clean:
                        continue
                    is_incidental = bool(_INCIDENTAL_CONTEXT_RE.search(line_clean))
                    is_corridor = bool(_CORRIDOR_CONTEXT_RE.search(line_clean))

                    for m in _EXPLICIT_RANGE_RE.finditer(line_clean):
                        if is_incidental and not is_corridor:
                            continue
                        s_raw, e_raw = m.group(1), m.group(2)
                        s_km, e_km = _ch_to_km(s_raw), _ch_to_km(e_raw)
                        if e_km > s_km:
                            explicit_ranges.append((s_km, e_km, s_raw, e_raw, p_num))

                    for raw, km in parse_chainage(line_clean):
                        if is_incidental and not is_corridor:
                            incidental_mentions.append((km, raw, p_num))
                        elif is_corridor:
                            corridor_mentions.append((km, raw, p_num))
                        else:
                            general_mentions.append((km, raw, p_num))
        finally:
            doc.close()

        # Select primary boundary source
        source_pool = corridor_mentions + general_mentions
        uncertain = False
        uncertainty_notes: List[str] = []

        if explicit_ranges:
            # Prefer the widest explicit project-level range, but flag conflicting explicit ranges
            best = max(explicit_ranges, key=lambda r: r[1] - r[0])
            start_km, end_km, start_raw, end_raw, start_pg, end_pg = (
                best[0], best[1], best[2], best[3], best[4], best[4]
            )
            method = "Explicit Project Range"
            # Check if other explicit ranges exceed or conflict significantly
            other_starts = [r[0] for r in explicit_ranges if abs(r[0] - start_km) > 1.0]
            other_ends = [r[1] for r in explicit_ranges if abs(r[1] - end_km) > 1.0]
            if other_starts or other_ends:
                # Only flag if another explicit range extends outside the selected boundary
                outside = [r for r in explicit_ranges if r[0] < start_km - 0.05 or r[1] > end_km + 0.05]
                if outside:
                    uncertain = True
                    uncertainty_notes.append(
                        f"Conflicting explicit ranges detected (e.g., {outside[0][2]}–{outside[0][3]} on Page {outside[0][4]})."
                    )
        elif source_pool:
            min_ch = min(source_pool, key=lambda x: x[0])
            max_ch = max(source_pool, key=lambda x: x[0])
            start_km, start_raw, start_pg = min_ch
            end_km, end_raw, end_pg = max_ch
            method = "Corridor Mentions" if corridor_mentions else "General Mentions (No Explicit Header Range)"
            if not corridor_mentions:
                uncertain = True
                uncertainty_notes.append("No explicit 'From...To' or 'Design Chainage' header found; derived from general chainage mentions.")
        else:
            continue

        # Identify potential outliers in general mentions outside [start_km, end_km]
        outliers = [
            m for m in (corridor_mentions + general_mentions)
            if m[0] < start_km - 0.5 or m[0] > end_km + 0.5
        ]
        if outliers:
            uncertain = True
            sample_out = ", ".join(f"{o[1]} (p.{o[2]})" for o in outliers[:3])
            uncertainty_notes.append(f"{len(outliers)} chainage mention(s) fall outside [{start_raw}–{end_raw}]: {sample_out}.")

        spans.append({
            "Document": doc_name,
            "Start_Km": start_km,
            "End_Km": end_km,
            "Start_Raw": start_raw,
            "End_Raw": end_raw,
            "Start_Page": start_pg,
            "End_Page": end_pg,
            "Detection_Method": method,
            "Uncertain": uncertain,
            "Uncertainty_Notes": " ".join(uncertainty_notes),
            "Incidental_Filtered_Count": len(incidental_mentions),
        })
    return spans


def audit_schedules_and_tcs(
    base_dir: str,
    precomputed_spans: Optional[List[Dict]] = None,
) -> List[AuditObservation]:
    obs: List[AuditObservation] = []
    spans = precomputed_spans if precomputed_spans is not None else get_chainage_spans(base_dir)
    idx = 1

    # Flag uncertain / ambiguous boundary detections for human review
    for sp in spans:
        if sp.get("Uncertain"):
            obs.append(AuditObservation(
                id=f"XDOC-AMB-{idx:03d}",
                category="Cross-Document Consistency",
                severity="Advisory",
                title=f"Uncertain Chainage Boundary Detection: {sp['Document']}",
                description=(
                    f"Detected span Km {sp['Start_Raw']} to Km {sp['End_Raw']} via {sp['Detection_Method']}. "
                    f"{sp['Uncertainty_Notes']}"
                ),
                evidences=[EvidenceRef(
                    document_name=sp["Document"],
                    section_or_sheet=sp["Detection_Method"],
                    page_or_row=f"Pages {sp['Start_Page']}, {sp['End_Page']}",
                    extracted_value=f"Start: {sp['Start_Raw']}, End: {sp['End_Raw']} (Incidental filtered: {sp['Incidental_Filtered_Count']})"
                )],
                code_clause="NHAI Model EPC Agreement — Schedule A/B Consistency",
                suggested_action="Manually verify project start/end chainages against the Schedule A alignment table."
            ))
            idx += 1

    # Cross-check project start/end chainages across Schedules & TCS
    if len(spans) >= 2:
        ref = spans[0]
        for other in spans[1:]:
            if abs(other["Start_Km"] - ref["Start_Km"]) > 0.05 or abs(other["End_Km"] - ref["End_Km"]) > 0.05:
                either_uncertain = bool(ref.get("Uncertain") or other.get("Uncertain"))
                obs.append(AuditObservation(
                    id=f"XDOC-CH-{idx:03d}",
                    category="Cross-Document Consistency",
                    severity="Advisory" if either_uncertain else "Major",
                    title=(
                        f"Potential Chainage Boundary Mismatch (Requires Verification): {ref['Document']} vs {other['Document']}"
                        if either_uncertain
                        else f"Chainage Boundary Mismatch: {ref['Document']} vs {other['Document']}"
                    ),
                    description=(
                        f"{ref['Document']} spans Km {ref['Start_Raw']} to Km {ref['End_Raw']} ({ref['Detection_Method']}), whereas "
                        f"{other['Document']} spans Km {other['Start_Raw']} to Km {other['End_Raw']} ({other['Detection_Method']})."
                    ),
                    evidences=[
                        EvidenceRef(
                            document_name=ref["Document"],
                            section_or_sheet=ref["Detection_Method"],
                            page_or_row=f"Pages {ref['Start_Page']}, {ref['End_Page']}",
                            extracted_value=f"Start: {ref['Start_Raw']}, End: {ref['End_Raw']}"
                        ),
                        EvidenceRef(
                            document_name=other["Document"],
                            section_or_sheet=other["Detection_Method"],
                            page_or_row=f"Pages {other['Start_Page']}, {other['End_Page']}",
                            extracted_value=f"Start: {other['Start_Raw']}, End: {other['End_Raw']}"
                        )
                    ],
                    code_clause="NHAI Model EPC Agreement — Schedule A/B Consistency",
                    suggested_action="Reconcile design chainage limits across Schedule A, Schedule B, and TCS Schedule before bid release."
                ))
                idx += 1
    return obs


# ---------------------------------------------------------
# 4. PATSC & MANDATORY DPR ANNEXURES COMPLETENESS CHECK
# ---------------------------------------------------------
def _scan_main_dpr_for_sections(
    main_dpr_path: str,
    mandatory_items: List[Tuple[str, List[str], str]],
    max_pages: int = 25,
) -> Tuple[Dict[str, Tuple[str, str]], Optional[str]]:
    """
    Inspects Main DPR PDF bookmarks (TOC) and first `max_pages` pages using PyMuPDF.
    Returns (matches_by_label, error_reason_if_unverifiable).
    """
    matches: Dict[str, Tuple[str, str]] = {}
    try:
        doc = fitz.open(main_dpr_path)
    except Exception as e:
        return matches, f"Unable to open Main DPR PDF: {_sanitize_error_message(e)}"

    try:
        toc = doc.get_toc() or []
        toc_entries = [(title, page) for _, title, page in toc if title]

        page_texts: List[Tuple[int, str]] = []
        total_chars = 0
        for p_idx in range(min(max_pages, len(doc))):
            txt = doc[p_idx].get_text("text") or ""
            total_chars += len(txt.strip())
            page_texts.append((p_idx + 1, txt))

        if not toc_entries and total_chars < 50:
            return matches, "Main DPR PDF appears scanned or contains no extractable text in the first 25 pages."

        for label, keywords, _ in mandatory_items:
            # 1. Check PDF bookmarks / outline first
            for title, pg in toc_entries:
                if any(k in title.lower() for k in keywords):
                    matches[label] = (f"TOC Bookmark (Page {pg})", title.strip()[:100])
                    break
            if label in matches:
                continue

            # 2. Check text of TOC / introductory pages (headings/TOC entries only, not prose or counts)
            heading_re = re.compile(r"^(?:chapter|section|annexure|appendix|volume|\d+(?:\.\d+)*\.?)\s+", re.IGNORECASE)
            for pg_num, txt in page_texts:
                for line in txt.splitlines():
                    stripped = line.strip()
                    low = stripped.lower()
                    if not low or len(stripped) > 120 or "=" in stripped or "nos." in low:
                        continue
                    if heading_re.match(stripped) and any(k in low for k in keywords):
                        matches[label] = (f"Page {pg_num}", stripped[:100])
                        break
                if label in matches:
                    break
    finally:
        doc.close()

    return matches, None


def audit_package_completeness(base_dir: str) -> List[AuditObservation]:
    obs: List[AuditObservation] = []

    # Collect non-archive files only (ignore .zip, .rar, hidden files, temp Office files)
    non_archive_files = []
    for root, _, files in os.walk(base_dir):
        for fname in files:
            low = fname.lower()
            ext = os.path.splitext(low)[1]
            if fname.startswith(".") or fname.startswith("~$") or ext in IGNORED_EXTENSIONS:
                continue
            non_archive_files.append(os.path.join(root, fname))

    if not non_archive_files:
        return obs

    mandatory_items = [
        ("Road Safety Audit (RSA)", ["road safety", "safety audit", "rsa"], "IRC:SP:88-2019 — Mandatory Stage-1/2 Road Safety Audit"),
        ("Pavement Design Report", ["pavement design", "pavement", "irc:37", "irc 37", "crust"], "IRC:37-2018 — Flexible Pavement Design"),
        ("Traffic Survey & Forecast Report", ["traffic survey", "traffic", "pcu", "msa"], "IRC:SP:19 — Traffic & Axle Load Survey"),
        ("Land Acquisition (LA) / 3A-3D Plan", ["land acquisition", "la plan", "3a", "3d", "right of way", "row"], "NH Act 1956 / NHAI Pre-Bid LA Readiness"),
        ("Hydrological & Drainage Design", ["hydrolog", "drainage", "culvert", "cross drainage"], "IRC:SP:13 / IRC:SP:42 — Drainage & Cross-Drainage"),
    ]

    # Locate Main DPR PDF if present
    main_dpr_path = (
        find_file(base_dir, "*Main Report*.pdf")
        or find_file(base_dir, "*Draft DPR*.pdf")
        or find_file(base_dir, "*Final DPR*.pdf")
    )

    dpr_matches: Dict[str, Tuple[str, str]] = {}
    dpr_unverifiable_reason: Optional[str] = None
    if main_dpr_path:
        dpr_matches, dpr_unverifiable_reason = _scan_main_dpr_for_sections(main_dpr_path, mandatory_items)

    idx = 1
    for label, keywords, clause in mandatory_items:
        # 1. Check standalone file / folder name (excluding the Main DPR itself)
        separate_file = next(
            (
                p for p in non_archive_files
                if p != main_dpr_path and any(k in os.path.basename(p).lower() for k in keywords)
            ),
            None,
        )

        if separate_file:
            # Found as a separate file — no deficiency to flag
            continue

        # 2. Check inside Main DPR PDF
        if label in dpr_matches:
            ref_loc, snippet = dpr_matches[label]
            obs.append(AuditObservation(
                id=f"PKG-EMB-{idx:03d}",
                category="Package Completeness",
                severity="Advisory",
                title=f"Embedded in Main DPR (No Standalone File): {label}",
                description=f"Status: Found inside the main DPR ({os.path.basename(main_dpr_path)}). Confirm whether a standalone annexure is also required for PATSC.",
                evidences=[EvidenceRef(
                    document_name=os.path.basename(main_dpr_path),
                    section_or_sheet="Main DPR TOC / Text Scan",
                    page_or_row=ref_loc,
                    extracted_value=snippet
                )],
                code_clause=clause,
                suggested_action=f"Verify that the embedded {label} chapter in {os.path.basename(main_dpr_path)} is complete."
            ))
            idx += 1
            continue

        # 3. Unable to verify (Main DPR missing or unreadable/scanned)
        if not main_dpr_path or dpr_unverifiable_reason:
            reason = dpr_unverifiable_reason or "No Main DPR PDF was found to check for embedded chapters."
            obs.append(AuditObservation(
                id=f"PKG-UNV-{idx:03d}",
                category="Package Completeness",
                severity="Advisory",
                title=f"Unable to Verify Mandatory Annexure: {label}",
                description=f"Status: Unable to verify. Not found as a standalone file across {len(non_archive_files)} non-archive files, and embedded check could not complete ({reason}).",
                evidences=[EvidenceRef(
                    document_name=os.path.basename(main_dpr_path) if main_dpr_path else "DPR Package Directory",
                    section_or_sheet="Package Completeness Scan",
                    page_or_row=f"{len(non_archive_files)} non-archive files scanned",
                    extracted_value=reason
                )],
                code_clause=clause,
                suggested_action=f"Manually confirm presence of {label} before PATSC appraisal."
            ))
            idx += 1
            continue

        # 4. Not detected in standalone files OR Main DPR TOC/initial pages
        obs.append(AuditObservation(
            id=f"PKG-COMP-{idx:03d}",
            category="Package Completeness",
            severity="Advisory",
            title=f"Mandatory DPR Annexure Not Detected: {label}",
            description=(
                f"Status: Not detected. Not found as a standalone file across {len(non_archive_files)} non-archive files "
                f"nor in the TOC/first 25 pages of {os.path.basename(main_dpr_path)}."
            ),
            evidences=[EvidenceRef(
                document_name=os.path.basename(main_dpr_path),
                section_or_sheet="Directory & Main DPR Scan (Archives Ignored)",
                page_or_row=f"{len(non_archive_files)} files + Pages 1–25",
                extracted_value=f"Searched keywords: {', '.join(keywords)}"
            )],
            code_clause=clause,
            suggested_action=f"Confirm whether {label} appears later in the Main DPR or upload the standalone annexure before PATSC review."
        ))
        idx += 1

    return obs


# ---------------------------------------------------------
# 5. GEMINI AI DEEP TEXT AUDITOR (Schedule B vs TCS)
# ---------------------------------------------------------
def run_ai_deep_audit(base_dir: str) -> List[AuditObservation]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or "paste_your" in api_key.lower():
        return [AuditObservation(
            id="AI-TXT-ERR-001",
            category="Technical Schedule Validation",
            severity="Advisory",
            title="Gemini AI Deep Audit Skipped — Missing API Key",
            description="GEMINI_API_KEY is not configured in `.env`. Deterministic audit results remain intact.",
            evidences=[EvidenceRef(
                document_name="Environment Configuration",
                section_or_sheet="Gemini Text Audit",
                page_or_row="N/A",
                extracted_value="GEMINI_API_KEY not set"
            )],
            code_clause="System Configuration",
            suggested_action="Add a valid GEMINI_API_KEY to `.env` and re-run the audit to enable AI schedule comparison."
        )]

    sched_b = find_file(base_dir, "*Schedule B*.pdf")
    tcs_sched = find_file(base_dir, "*TCS Schedule*.pdf")
    if not sched_b or not tcs_sched:
        return [AuditObservation(
            id="AI-TXT-ERR-002",
            category="Technical Schedule Validation",
            severity="Advisory",
            title="Gemini AI Deep Audit Skipped — Required Schedule PDFs Missing",
            description="Schedule B and/or TCS Schedule PDF could not be located in the DPR directory.",
            evidences=[EvidenceRef(
                document_name="DPR Package Directory",
                section_or_sheet="Schedule Lookup",
                page_or_row="N/A",
                extracted_value=f"Schedule B: {bool(sched_b)}, TCS Schedule: {bool(tcs_sched)}"
            )],
            code_clause="System Configuration",
            suggested_action="Ensure both Schedule B and TCS Schedule PDFs exist in `sample_data/` and retry."
        )]

    def extract_sample_text(pdf_path: str, max_pages: int = 8) -> str:
        doc = fitz.open(pdf_path)
        try:
            chunks = []
            for i in range(min(max_pages, len(doc))):
                chunks.append(f"--- {os.path.basename(pdf_path)} | Page {i + 1} ---\n{doc[i].get_text()}")
            return "\n".join(chunks)
        finally:
            doc.close()

    prompt = f"""You are an NHAI Principal Highway Appraisal Auditor.
Compare the excerpts from Schedule B and TCS Schedule below.
Identify up to 5 concrete, evidence-backed discrepancies, missing parameters, or IRC/MoRTH compliance risks.
ONLY cite values explicitly present in the text. Never invent numbers.

{extract_sample_text(sched_b, 8)}

{extract_sample_text(tcs_sched, 6)}
"""

    class AIResponse(BaseModel):
        observations: List[AuditObservation]

    try:
        client = genai.Client(api_key=api_key)
        resp = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=prompt,
            config={"response_mime_type": "application/json", "response_schema": AIResponse}
        )
        if not resp or not resp.parsed:
            raise ValueError("Empty or unparseable structured response from Gemini.")
        return resp.parsed.observations
    except Exception as e:
        err_title, err_action = _classify_gemini_error(e)
        return [AuditObservation(
            id="AI-TXT-ERR-003",
            category="Technical Schedule Validation",
            severity="Advisory",
            title=f"Gemini AI Deep Audit Failed — {err_title}",
            description=f"AI schedule audit did not complete ({_sanitize_error_message(e)}). Deterministic findings remain valid.",
            evidences=[EvidenceRef(
                document_name=f"{os.path.basename(sched_b)} & {os.path.basename(tcs_sched)}",
                section_or_sheet="Gemini Text Audit",
                page_or_row="Execution Error",
                extracted_value=err_title
            )],
            code_clause="AI Audit Execution Status",
            suggested_action=err_action
        )]


# ---------------------------------------------------------
# 6. MULTIMODAL VISION AUDITOR (TCS Engineering Drawings)
# ---------------------------------------------------------
def find_tcs_drawing_pdf(base_dir: str) -> Tuple[Optional[str], Optional[str]]:
    """
    Searches strictly inside a 'Typical Cross Sections' directory for drawing PDFs,
    explicitly excluding any filename containing 'Schedule'.
    Returns (selected_pdf_path, error_reason_if_not_found).
    """
    tcs_dirs = []
    for root, dirs, _ in os.walk(base_dir):
        for d in dirs:
            if "typical cross section" in d.lower():
                tcs_dirs.append(os.path.join(root, d))

    if not tcs_dirs:
        return None, "No 'Typical Cross Sections' directory found in the DPR folder."

    candidates = []
    for t_dir in sorted(tcs_dirs):
        for root, _, files in os.walk(t_dir):
            for fname in sorted(files):
                low = fname.lower()
                if not low.endswith(".pdf") or fname.startswith(".") or fname.startswith("~$"):
                    continue
                if "schedule" in low:
                    continue
                candidates.append(os.path.join(root, fname))

    if not candidates:
        return None, "No non-schedule drawing PDFs found inside 'Typical Cross Sections'."

    return candidates[0], None


def run_vision_tcs_audit(base_dir: str) -> List[AuditObservation]:
    tcs_drawing, lookup_err = find_tcs_drawing_pdf(base_dir)
    if not tcs_drawing:
        return [AuditObservation(
            id="VIS-ERR-001",
            category="Engineering Drawing (Vision)",
            severity="Advisory",
            title="Vision Drawing Audit Skipped — No TCS Drawing PDF Found",
            description=f"{lookup_err} Schedule PDFs were intentionally excluded and not substituted.",
            evidences=[EvidenceRef(
                document_name="Typical Cross Sections Directory",
                section_or_sheet="Drawing Lookup",
                page_or_row="N/A",
                extracted_value=lookup_err or "Not found"
            )],
            code_clause="Drawing Selection Guardrail",
            suggested_action="Place TCS engineering drawing PDFs inside `sample_data/Typical Cross Sections/` and retry."
        )]

    doc_name = os.path.basename(tcs_drawing)
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or "paste_your" in api_key.lower():
        return [AuditObservation(
            id="VIS-ERR-002",
            category="Engineering Drawing (Vision)",
            severity="Advisory",
            title=f"Vision Drawing Audit Skipped — Missing API Key (Selected: {doc_name})",
            description=f"Selected drawing '{doc_name}' from Typical Cross Sections, but GEMINI_API_KEY is not configured in `.env`. Deterministic findings remain intact.",
            evidences=[EvidenceRef(
                document_name=doc_name,
                section_or_sheet="Typical Cross Sections",
                page_or_row="N/A",
                extracted_value="GEMINI_API_KEY not set"
            )],
            code_clause="System Configuration",
            suggested_action="Add a valid GEMINI_API_KEY to `.env` and retry the Vision audit."
        )]

    class AIResponse(BaseModel):
        observations: List[AuditObservation]

    try:
        doc = fitz.open(tcs_drawing)
        try:
            contents = [
                f"""You are an NHAI Highway Geometric Design & Cross-Section Auditor.
Inspect these Typical Cross Section (TCS) engineering drawing pages from '{doc_name}'.
Verify carriageway width, paved/earthen shoulder widths, camber/cross-fall, median/utility corridor, and ROW against IRC:SP:84 / IRC:73.
Identify up to 3 concrete observations (missing dimension labels, non-standard widths, or safety/drainage risks).
Set category to "Engineering Drawing (Vision)", set evidence document_name to "{doc_name}", and cite the exact page number."""
            ]
            for i in range(min(2, len(doc))):
                pix = doc[i].get_pixmap(dpi=150)
                contents.append(types.Part.from_bytes(data=pix.tobytes("png"), mime_type="image/png"))
        finally:
            doc.close()

        client = genai.Client(api_key=api_key)
        resp = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=contents,
            config={"response_mime_type": "application/json", "response_schema": AIResponse}
        )
        if not resp or not resp.parsed:
            raise ValueError("Empty or unparseable structured response from Gemini Vision.")

        # Ensure every observation clearly identifies the selected drawing filename
        for item in resp.parsed.observations:
            if doc_name not in item.description:
                item.description = f"[Source Drawing: {doc_name}] {item.description}"
            for ev in item.evidences:
                if not ev.document_name:
                    ev.document_name = doc_name
        return resp.parsed.observations
    except Exception as e:
        err_title, err_action = _classify_gemini_error(e)
        return [AuditObservation(
            id="VIS-ERR-003",
            category="Engineering Drawing (Vision)",
            severity="Advisory",
            title=f"Gemini Vision Audit Failed ({doc_name}) — {err_title}",
            description=f"Vision audit on '{doc_name}' did not complete ({_sanitize_error_message(e)}). Deterministic findings remain valid.",
            evidences=[EvidenceRef(
                document_name=doc_name,
                section_or_sheet="Typical Cross Sections (Vision)",
                page_or_row="Execution Error",
                extracted_value=err_title
            )],
            code_clause="AI Audit Execution Status",
            suggested_action=err_action
        )]


def run_full_audit_with_context(
    base_dir: str = "sample_data",
    use_ai: bool = False,
    use_vision: bool = False,
) -> Tuple[List[AuditObservation], List[Dict]]:
    """Runs the full audit while computing chainage spans only once."""
    results: List[AuditObservation] = []
    results.extend(audit_curve_report(base_dir))
    results.extend(audit_cost_estimate(base_dir))

    chainage_spans = get_chainage_spans(base_dir)
    results.extend(audit_schedules_and_tcs(base_dir, precomputed_spans=chainage_spans))
    results.extend(audit_package_completeness(base_dir))

    if use_ai:
        results.extend(run_ai_deep_audit(base_dir))
    if use_vision:
        results.extend(run_vision_tcs_audit(base_dir))
    return results, chainage_spans


def run_full_audit(base_dir: str = "sample_data", use_ai: bool = False, use_vision: bool = False) -> List[AuditObservation]:
    """Backwards-compatible wrapper returning observations only."""
    results, _ = run_full_audit_with_context(base_dir, use_ai=use_ai, use_vision=use_vision)
    return results