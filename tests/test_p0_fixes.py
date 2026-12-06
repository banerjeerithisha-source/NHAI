import os
import json
import tempfile
import unittest
from unittest.mock import patch, MagicMock
import pandas as pd
import fitz

from src.audit_engine import (
    audit_curve_report,
    audit_cost_estimate,
    get_chainage_spans,
    audit_schedules_and_tcs,
    find_tcs_drawing_pdf,
    audit_package_completeness,
    run_ai_deep_audit,
    run_vision_tcs_audit,
    run_full_audit_with_context,
)
from src.pdf_report import generate_pdf_report


def _make_pdf(path: str, pages: list[str], toc: list | None = None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    doc = fitz.open()
    for text in pages:
        page = doc.new_page()
        page.insert_text((72, 72), text)
    if toc:
        doc.set_toc(toc)
    doc.save(path)
    doc.close()


class TestP0Fixes(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.base = self.tmp.name

    def tearDown(self):
        self.tmp.cleanup()

    # TASK 1: Excel Row Provenance with Skipped Title Blocks
    def test_excel_row_provenance_curve_and_boq(self):
        # Curve Report with 4 title rows before header on Excel Row 5; bad curve on Excel Row 6
        curve_path = os.path.join(self.base, "Curve Report Test.xlsx")
        rows = [
            ["NHAI PROJECT TITLE", None, None],       # Row 1
            ["NH-753B ALIGNMENT", None, None],        # Row 2
            [None, None, None],                       # Row 3
            ["CURVE DATA", None, None],               # Row 4
            ["Chainage", "Radius", "Superelevation"], # Row 5 (Header)
            ["12+500", 120, 8.5],                     # Row 6 (Data -> Critical Radius + Major SE)
        ]
        pd.DataFrame(rows).to_excel(curve_path, sheet_name="Curves", index=False, header=False)

        curve_obs = audit_curve_report(self.base)
        self.assertEqual(len(curve_obs), 2)
        for o in curve_obs:
            self.assertEqual(o.evidences[0].section_or_sheet, "Curves")
            self.assertEqual(o.evidences[0].page_or_row, "Row 6")

        # Cost Estimate with 3 title rows before header on Excel Row 4; col numbers on Row 5;
        # math error on Row 6; duplicate on Row 7 & Row 8
        boq_path = os.path.join(self.base, "Cost Estimate Test.xlsx")
        boq_rows = [
            ["PROJECT COST ESTIMATE", None, None, None],     # Row 1
            ["PACKAGE 1", None, None, None],                 # Row 2
            [None, None, None, None],                        # Row 3
            ["Description", "Qty", "Rate", "Amount"],        # Row 4 (Header)
            [1, 2, 3, 4],                                    # Row 5 (Column numbering - skip)
            ["Bituminous Macadam Layer Work", 10, 500, 999], # Row 6 (Math mismatch)
            ["Supply and fixing of W-beam metal crash barrier", 5, 100, 500],  # Row 7
            ["Supply and fixing of W-beam metal crash barrier", 5, 100, 500],  # Row 8 (Duplicate)
        ]
        pd.DataFrame(boq_rows).to_excel(boq_path, sheet_name="ABS Road", index=False, header=False)

        boq_obs = audit_cost_estimate(self.base)
        math_obs = [o for o in boq_obs if o.id.startswith("BOQ-MATH")]
        dup_obs = [o for o in boq_obs if o.id.startswith("BOQ-DUP")]
        self.assertEqual(len(math_obs), 1)
        self.assertEqual(math_obs[0].evidences[0].page_or_row, "Row 6")
        self.assertEqual(len(dup_obs), 1)
        self.assertEqual(dup_obs[0].evidences[0].page_or_row, "Row 8 & Row 7")

    # TASK 2: Chainage Extraction (Explicit Range + Cross-Road Filtering + Ambiguity)
    def test_chainage_extraction_and_single_pass(self):
        _make_pdf(
            os.path.join(self.base, "Schedule A (NH-753B).pdf"),
            [
                "Project Highway Design Chainage from Km 118+000 to Km 172+500.\n"
                "Cross road intersecting at Km 0+000 near village road."
            ],
        )
        _make_pdf(
            os.path.join(self.base, "Schedule B (NH-753B).pdf"),
            [
                "Design Chainage from Km 118+000 to Km 171+000.\n"
                "Reference point at Km 205+000."
            ],
        )

        spans = get_chainage_spans(self.base)
        self.assertEqual(len(spans), 2)
        self.assertEqual(spans[0]["Start_Km"], 118.0)
        self.assertEqual(spans[0]["End_Km"], 172.5)
        self.assertEqual(spans[0]["Incidental_Filtered_Count"], 1)
        self.assertTrue(spans[1]["Uncertain"])  # 205+000 outlier flagged

        obs = audit_schedules_and_tcs(self.base, precomputed_spans=spans)
        self.assertTrue(any(o.id.startswith("XDOC-AMB") for o in obs))
        self.assertTrue(any(o.id.startswith("XDOC-CH") for o in obs))

    # TASK 3: Vision Document Selection
    def test_vision_selection_excludes_schedule(self):
        _make_pdf(os.path.join(self.base, "TCS Schedule NH-753B.pdf"), ["Schedule text"])
        path, err = find_tcs_drawing_pdf(self.base)
        self.assertIsNone(path)
        self.assertIn("Typical Cross Sections", err)

        tcs_dir = os.path.join(self.base, "Typical Cross Sections")
        _make_pdf(os.path.join(tcs_dir, "TCS Schedule Copy.pdf"), ["Schedule copy"])
        path, err = find_tcs_drawing_pdf(self.base)
        self.assertIsNone(path)

        drawing_path = os.path.join(tcs_dir, "TCS-Type-I-Drawing.pdf")
        _make_pdf(drawing_path, ["Drawing page"])
        path, err = find_tcs_drawing_pdf(self.base)
        self.assertEqual(path, drawing_path)
        self.assertIsNone(err)

    # TASK 4: Gemini Error Handling (Mocked API Failures)
    def test_gemini_error_handling_no_crash_and_no_secret_leak(self):
        _make_pdf(os.path.join(self.base, "Schedule B.pdf"), ["Schedule B text"])
        _make_pdf(os.path.join(self.base, "TCS Schedule.pdf"), ["TCS text"])
        _make_pdf(os.path.join(self.base, "Typical Cross Sections", "TCS-01.pdf"), ["Drawing"])

        with patch.dict(os.environ, {"GEMINI_API_KEY": "AIzaFakeSecretKey12345678901234567890"}):
            with patch("src.audit_engine.genai.Client") as mock_client:
                mock_client.return_value.models.generate_content.side_effect = RuntimeError(
                    "429 RESOURCE_EXHAUSTED for AIzaFakeSecretKey12345678901234567890"
                )
                txt_obs = run_ai_deep_audit(self.base)
                vis_obs = run_vision_tcs_audit(self.base)

        self.assertEqual(len(txt_obs), 1)
        self.assertEqual(txt_obs[0].severity, "Advisory")
        self.assertNotIn("AIzaFakeSecretKey", txt_obs[0].description)

        self.assertEqual(len(vis_obs), 1)
        self.assertEqual(vis_obs[0].severity, "Advisory")
        self.assertIn("TCS-01.pdf", vis_obs[0].title)
        self.assertNotIn("AIzaFakeSecretKey", vis_obs[0].description)

    # TASK 5: Package Completeness (Ignores ZIPs + Inspects Main DPR TOC)
    def test_package_completeness_ignores_zip_and_checks_main_dpr(self):
        # Create a ZIP that should be ignored
        with open(os.path.join(self.base, "Road Safety Audit.zip"), "wb") as f:
            f.write(b"PK\x03\x04")

        # Separate file for Pavement Design
        _make_pdf(os.path.join(self.base, "Pavement Design Report.pdf"), ["IRC 37"])

        # Main DPR with embedded Hydrological & Drainage chapter in TOC
        _make_pdf(
            os.path.join(self.base, "NH 753B Draft DPR (Main Report).pdf"),
            ["Table of Contents\nChapter 7: Hydrological and Drainage Design"],
            toc=[[1, "Chapter 7: Hydrological and Drainage Design", 1]],
        )

        obs = audit_package_completeness(self.base)
        titles = [o.title for o in obs]
        # Pavement Design found as separate file -> not flagged
        self.assertFalse(any("Pavement Design" in t for t in titles))
        # Drainage found inside Main DPR -> flagged as Embedded, not Missing
        self.assertTrue(any("Embedded in Main DPR" in t and "Hydrological" in t for t in titles))
        # RSA only existed as a .zip -> must be Not Detected (ZIP ignored)
        self.assertTrue(any("Not Detected" in t and "Road Safety Audit" in t for t in titles))

    # TASK 6: End-to-End Export Regression (JSON, CSV, PDF)
    def test_exports_and_pdf_generation(self):
        _make_pdf(os.path.join(self.base, "Schedule A.pdf"), ["From Km 10+000 to Km 20+000"])
        _make_pdf(os.path.join(self.base, "Schedule B.pdf"), ["From Km 10+000 to Km 25+000"])
        obs, spans = run_full_audit_with_context(self.base, use_ai=False, use_vision=False)
        self.assertTrue(len(obs) >= 1)
        self.assertEqual(len(spans), 2)

        json_payload = json.dumps([o.model_dump() for o in obs])
        self.assertTrue(len(json_payload) > 10)

        pdf_bytes = generate_pdf_report(obs)
        self.assertTrue(pdf_bytes.startswith(b"%PDF"))



    # P1: Multiline Design Ch. / Design Chainage across all 4 schedules
    def test_multiline_design_ch_all_schedules(self):
        _make_pdf(
            os.path.join(self.base, "Schedule A (NH-753B).pdf"),
            [
                "Existing reference: 175+100",
                "Upgradation of GJ/MH Border-Sagbara-Netrang Section (Design Ch. 116+670 to\nDesign Ch. 172+900) of NH-753B.",
            ],
        )
        _make_pdf(
            os.path.join(self.base, "Schedule B (NH-753B).pdf"),
            ["Design Chainage 116+670 to\n172+900"],
        )
        _make_pdf(
            os.path.join(self.base, "Schedule C (NH-753B).pdf"),
            ["Project Facilities from Km 116+670 to Km 172+900"],
        )
        _make_pdf(
            os.path.join(self.base, "TCS Schedule NH-753B.pdf"),
            ["TCS Applicability: Design Ch. 116+670 - 172+900"],
        )

        spans = get_chainage_spans(self.base)
        self.assertEqual(len(spans), 4)
        for sp in spans:
            self.assertEqual(sp["Start_Km"], 116.67)
            self.assertEqual(sp["End_Km"], 172.9)

        obs = audit_schedules_and_tcs(self.base, precomputed_spans=spans)
        # Zero chainage mismatch findings (175+100 must not override boundary)
        self.assertFalse(any(o.id.startswith("XDOC-CH") for o in obs))


if __name__ == "__main__":
    unittest.main()