# NHAI DPR Automated Review & Validation Engine (Hackathon 8.0)

An AI-enabled, evidence-linked Proof of Concept for automated technical schedule validation, BOQ arithmetic verification, cross-document chainage reconciliation, and officer appraisal of National Highway Detailed Project Reports (DPRs).

## Key Features

- **4-Layer Validation Pipeline** ([src/audit_engine.py](src/audit_engine.py)):
  1. **Geometric & IRC Rules:** Parses horizontal/vertical curve reports and checks super-elevation & radii against `IRC:SP:84-2019` / `IRC:38-1988`.
  2. **BOQ Cost Arithmetic:** Audits multi-sheet Excel workbooks for duplicate items, rate × quantity mismatches, and MoRTH Standard Data Book consistency.
  3. **Cross-Document Chainage Reconciliation:** Aligns design chainage spans across Schedule A, TCS Schedule, and Main DPR, plus PATSC annexure completeness checks.
  4. **Optional Gemini AI & Vision Audit:** Deep semantic cross-check (Schedule B vs TCS) and multimodal Vision inspection of TCS engineering drawings.
- **Interactive Appraisal Workbench (`frontend/` + [api_server.py](api_server.py)):**
  - React + Vite + Tailwind CSS UI with Dark/Light mode, liquid cursor, scroll-scrubbed 4-layer pipeline, and scroll-drawn corridor chainage matrix.
  - Severity/category/keyword filtering, evidence provenance blocks, and Human-in-the-Loop Officer Decisions (`Approved`, `Flagged`, `Dismissed`, `Pending Officer Review`).
  - One-click exports: **JSON**, **CSV**, and **Official PDF Appraisal Memo** ([src/pdf_report.py](src/pdf_report.py)).

## Repository Structure

```text
├── api_server.py        # Starlette + Uvicorn backend serving API & built React app
├── app.py               # Legacy Streamlit Officer Review Dashboard
├── frontend/            # React + Vite + Tailwind CSS frontend
├── src/
│   ├── audit_engine.py  # Deterministic + Gemini AI/Vision validation engine
│   ├── pdf_report.py    # Official Appraisal Memo PDF generator (fpdf2)
│   └── schemas.py       # Pydantic provenance & observation models
├── outputs/             # Pre-generated sample audit reports (NH-753B)
├── docs/                # Concept Note & Technical Documentation
├── tests/               # Unit tests
└── requirements.txt     # Python dependencies
```

## Setup & Run Locally

### 1. Backend (Python)
```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

*(Optional)* Create a `.env` file in the project root to enable Gemini AI Deep Audit & Vision:
```env
GEMINI_API_KEY=your_gemini_api_key
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run build
cd ..
```

### 3. Launch the Application
```bash
./venv/bin/python -m uvicorn api_server:app --host 0.0.0.0 --port 8080
```
Open **http://localhost:8080** in your browser.

*(Alternatively, run the Streamlit UI with `./venv/bin/python -m streamlit run app.py`.)*

> **Note:** Place your DPR PDF/Excel package inside `sample_data/` (ignored by Git) or specify any local folder path in the Workbench UI. If `sample_data/` is not present, the engine loads the pre-generated NH-753B audit report from `outputs/`.
