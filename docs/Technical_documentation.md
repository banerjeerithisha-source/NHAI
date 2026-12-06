# Technical Documentation: NHAI DPR Automated Review & Validation Engine

## 1. System Architecture
```text
[NHAI DPR Package: PDFs + Excel BOQ + Curve Reports]
                        │
        ┌───────────────┴───────────────┐
        ▼                               ▼
[Deterministic Parsers]       [AI Deep Audit Module]
(pandas / pdfplumber / fitz)   (Gemini 2.5 Flash + Pydantic)
        │                               │
        ▼                               ▼
[Rule & Consistency Engine]    [Semantic Schedule Cross-Check]
 - BOQ Arithmetic & Duplicates  - Schedule B vs TCS Schedule
 - IRC:73 / IRC:SP:84 Curves    - Evidence-grounded JSON output
 - Cross-Doc Chainage Bounds            │
        └───────────────┬───────────────┘
                        ▼
        [Unified AuditObservation Schema]
                        │
                        ▼
   [Streamlit Officer Dashboard & JSON/CSV Export]