import json
import os
import pandas as pd
import altair as alt
import streamlit as st
from src.audit_engine import run_full_audit_with_context
from src.pdf_report import generate_pdf_report

st.set_page_config(page_title="NHAI DPR Audit Engine", page_icon="🛣️", layout="wide")

st.title("🛣️ NHAI DPR Automated Review & Validation Engine")
st.caption("NHAI Innovation Hackathon 8.0 | Hybrid Deterministic + Multimodal AI PoC | Project: NH-753B (Sagbara–Netrang)")

with st.sidebar:
    st.header("Audit Controls")
    data_dir = st.text_input("DPR Data Folder", value="sample_data")
    use_ai = st.checkbox("Enable Gemini AI Deep Audit (Schedule B vs TCS)", value=False)
    use_vision = st.checkbox("Enable Gemini Vision Audit (TCS Drawings)", value=False)

    api_key = os.getenv("GEMINI_API_KEY", "")
    if (use_ai or use_vision) and (not api_key or "paste_your" in api_key):
        st.warning("Add your GEMINI_API_KEY in `.env` to activate AI/Vision modules.")

    run_btn = st.button("🚀 Run Full DPR Audit", type="primary", use_container_width=True)

if run_btn:
    with st.spinner("Auditing Curve Reports, BOQ Cost Estimates, Technical Schedules, and PATSC Annexures..."):
        obs_res, spans_res = run_full_audit_with_context(data_dir, use_ai=use_ai, use_vision=use_vision)
        st.session_state["observations"] = obs_res
        st.session_state["chainage_spans"] = spans_res

obs_list = st.session_state.get("observations", [])
spans = st.session_state.get("chainage_spans", [])

if not obs_list:
    st.info("Click **Run Full DPR Audit** in the sidebar to inspect the NH-753B DPR package.")
    st.stop()

# KPI Summary Row
c1, c2, c3, c4 = st.columns(4)
c1.metric("Total Findings", len(obs_list))
c2.metric("Critical", sum(1 for o in obs_list if o.severity == "Critical"))
c3.metric("Major", sum(1 for o in obs_list if o.severity == "Major"))
c4.metric("Minor / Advisory", sum(1 for o in obs_list if o.severity in ("Minor", "Advisory")))

# Visual Chainage Alignment Chart (reuses single-pass spans from audit)
if spans:
    st.subheader("📏 Cross-Document Chainage Alignment (Km Span)")
    span_df = pd.DataFrame(spans)
    tooltip_fields = [
        col for col in [
            "Document", "Start_Raw", "End_Raw", "Start_Page", "End_Page",
            "Detection_Method", "Uncertain"
        ]
        if col in span_df.columns
    ]
    chart = (
        alt.Chart(span_df)
        .mark_bar(height=24, cornerRadius=4)
        .encode(
            x=alt.X("Start_Km:Q", title="Design Chainage (Km)"),
            x2="End_Km:Q",
            y=alt.Y("Document:N", title="DPR Document", sort=None),
            color=alt.Color("Document:N", legend=None),
            tooltip=tooltip_fields,
        )
        .properties(height=180)
    )
    st.altair_chart(chart, use_container_width=True)

# Filters
sev_filter = st.multiselect(
    "Filter by Severity",
    ["Critical", "Major", "Minor", "Advisory"],
    default=["Critical", "Major", "Minor", "Advisory"]
)
cat_options = sorted(list({o.category for o in obs_list}))
cat_filter = st.multiselect("Filter by Category", cat_options, default=cat_options)

filtered = [o for o in obs_list if o.severity in sev_filter and o.category in cat_filter]

# Officer Review Cards
sev_icons = {"Critical": "🔴", "Major": "🟠", "Minor": "🟡", "Advisory": "🔵"}
for obs in filtered:
    with st.expander(f"{sev_icons[obs.severity]} [{obs.severity}] {obs.id} — {obs.title}", expanded=(obs.severity == "Critical")):
        st.markdown(f"**Category:** {obs.category}  |  **Code Clause:** `{obs.code_clause or 'N/A'}`")
        st.write(obs.description)
        st.markdown("**Supporting Evidence:**")
        for ev in obs.evidences:
            st.code(f"Doc: {ev.document_name} | Section/Sheet: {ev.section_or_sheet} | Ref: {ev.page_or_row}\nValue: {ev.extracted_value}")
        st.markdown(f"**Suggested Compliance Action:** {obs.suggested_action}")
        st.caption(f"⚠️ {obs.disclaimer}")

        # Human-in-the-Loop Officer Decision
        decision = st.radio(
            "Officer Decision",
            ["Pending Officer Review", "Approved", "Flagged", "Dismissed"],
            index=["Pending Officer Review", "Approved", "Flagged", "Dismissed"].index(obs.review_status),
            key=f"dec_{obs.id}",
            horizontal=True
        )
        obs.review_status = decision

# Export Section (JSON, CSV, Official PDF Appraisal Memo)
st.divider()
st.subheader("📤 Export Appraisal Reports")
col_a, col_b, col_c = st.columns(3)

json_bytes = json.dumps([o.model_dump() for o in obs_list], indent=2).encode("utf-8")
col_a.download_button("⬇️ Download Audit Report (JSON)", data=json_bytes, file_name="NH753B_Audit_Report.json", mime="application/json", use_container_width=True)

flat_rows = [{
    "ID": o.id, "Severity": o.severity, "Category": o.category, "Title": o.title,
    "Code Clause": o.code_clause, "Evidence": "; ".join(f"{e.document_name} ({e.page_or_row})" for e in o.evidences),
    "Suggested Action": o.suggested_action, "Officer Status": o.review_status
} for o in obs_list]
csv_bytes = pd.DataFrame(flat_rows).to_csv(index=False).encode("utf-8")
col_b.download_button("⬇️ Download Audit Report (CSV)", data=csv_bytes, file_name="NH753B_Audit_Report.csv", mime="text/csv", use_container_width=True)

pdf_bytes = generate_pdf_report(obs_list)
col_c.download_button("📄 Download Official PDF Memo", data=pdf_bytes, file_name="NH753B_Official_Appraisal_Memo.pdf", mime="application/pdf", use_container_width=True)