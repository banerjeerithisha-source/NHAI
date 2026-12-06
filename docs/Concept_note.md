# Concept Note: NHAI DPR Automated Review & Validation Engine
**Event:** NHAI Innovation Hackathon 8.0  
**Reference Project:** NH-753B (Sagbara–Netrang)  

## 1. Problem Statement & Operational Gap
Detailed Project Reports (DPRs) for National Highway projects span thousands of pages across technical schedules, geometric curve reports, BOQ cost estimates, and engineering drawings. Manual appraisal is inherently sample-based, dependent on individual officer workload, and prone to letting arithmetic errors, duplicated BOQ items, and cross-schedule chainage mismatches slip into the execution stage.

## 2. Proposed Solution
We propose a **Hybrid AI + Deterministic DPR Audit Engine**—not a generic document chatbot—built specifically for verifiable, evidence-linked DPR appraisal. Every machine-generated finding is strictly grounded in source documents with exact file, sheet/page, and row citations, classified by severity (`Critical`, `Major`, `Minor`, `Advisory`), mapped to IRC/MoRTH/NHAI clauses, and presented in a human-in-the-loop Officer Review Dashboard.

## 3. Methodology & Hybrid Architecture
1. **Deterministic Extraction & Validation (Zero-Hallucination Core):**
   - Parses structured Excel workbooks (`Curve Reports`, `Cost Estimates / BOQs`) and digital PDFs (`Schedule A–D`, `TCS Schedule`) using `pandas`, `openpyxl`, and `pdfplumber`.
   - Executes exact mathematical verification (`Qty × Rate = Amount`), duplicate BOQ detection, IRC geometric compliance checks (horizontal curve radius and superelevation limits per IRC:73 / IRC:SP:84), and cross-document chainage boundary reconciliation.
2. **Structured Generative AI Auditing (Gemini API):**
   - Uses `gemini-2.5-flash` with strict Pydantic structured JSON schemas to compare narrative and tabular technical schedules (`Schedule B` vs `TCS Schedule`), extracting semantic discrepancies while prohibiting unsupported assertions.
3. **Human-in-the-Loop Appraisal Dashboard:**
   - Built in Streamlit for NHAI Appraisal Officers to filter observations by severity/category, inspect side-by-side evidence, mark decisions (`Approved`, `Flagged`, `Dismissed`), and export standardized JSON/CSV audit logs.

## 4. Technology Stack
- **Language & Core:** Python 3.12, Pydantic v2 (strict evidence provenance schemas)
- **Document & Data Parsing:** `pdfplumber`, `PyMuPDF (fitz)`, `pandas`, `openpyxl`
- **AI / LLM Layer:** Google GenAI SDK (`gemini-2.5-flash`) with structured output enforcement
- **Frontend & Reporting:** Streamlit Officer Dashboard with one-click JSON/CSV report export

## 5. Intended Application & Impact
Designed to integrate directly into NHAI's pre-bid and PATSC appraisal workflow, reducing initial DPR screening time from weeks to minutes while ensuring 100% exhaustive arithmetic and cross-schedule coverage before Principal Experts and Appraisal Committees conduct final technical sign-off.