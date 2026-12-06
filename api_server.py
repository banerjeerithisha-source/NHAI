import json
import os
from pathlib import Path
from typing import Any, Dict, List

from dotenv import load_dotenv
from starlette.applications import Starlette
from starlette.middleware.cors import CORSMiddleware
from starlette.responses import FileResponse, JSONResponse, Response
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from src.audit_engine import run_full_audit_with_context
from src.pdf_report import generate_pdf_report
from src.schemas import AuditObservation

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent
OUTPUTS_JSON = BASE_DIR / "outputs" / "NH753B_Audit_Report.json"
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"


def _load_cached_observations() -> List[Dict[str, Any]]:
    if OUTPUTS_JSON.exists():
        with open(OUTPUTS_JSON, "r", encoding="utf-8") as f:
            return json.load(f)
    return []


def _default_chainage_spans() -> List[Dict[str, Any]]:
    return [
        {
            "Document": "Schedule A (NH-753B).pdf",
            "Start_Km": 116.67,
            "End_Km": 172.90,
            "Start_Raw": "116+670",
            "End_Raw": "172+900",
            "Start_Page": 1,
            "End_Page": 1,
            "Detection_Method": "Explicit Project Range",
            "Uncertain": True,
        },
        {
            "Document": "TCS Schedule NH-753B (02-09-2026).pdf",
            "Start_Km": 116.67,
            "End_Km": 172.90,
            "Start_Raw": "116+670",
            "End_Raw": "172+900",
            "Start_Page": 1,
            "End_Page": 5,
            "Detection_Method": "General Mentions",
            "Uncertain": True,
        },
        {
            "Document": "NH 753B Draft DPR (Main Report)-R1.pdf",
            "Start_Km": 116.67,
            "End_Km": 172.90,
            "Start_Raw": "116+670",
            "End_Raw": "172+900",
            "Start_Page": 1,
            "End_Page": 46,
            "Detection_Method": "Main DPR Span",
            "Uncertain": False,
        },
    ]


async def health(request):
    api_key = os.getenv("GEMINI_API_KEY", "")
    has_key = bool(api_key and "paste_your" not in api_key)
    return JSONResponse(
        {
            "status": "ok",
            "gemini_configured": has_key,
            "sample_data_exists": (BASE_DIR / "sample_data").exists(),
            "cached_report_exists": OUTPUTS_JSON.exists(),
        }
    )


async def sample_report(request):
    observations = _load_cached_observations()
    return JSONResponse(
        {
            "source": "cached_outputs",
            "project": "NH-753B (Sagbara-Netrang)",
            "observations": observations,
            "chainage_spans": _default_chainage_spans(),
        }
    )


async def run_audit(request):
    body = await request.json()
    data_dir = str(body.get("data_dir", "sample_data")).strip() or "sample_data"
    use_ai = bool(body.get("use_ai", False))
    use_vision = bool(body.get("use_vision", False))

    target_path = Path(data_dir)
    if not target_path.is_absolute():
        target_path = BASE_DIR / data_dir

    if not target_path.exists():
        # Fall back cleanly to pre-generated NH-753B audit output if sample_data isn't bundled
        observations = _load_cached_observations()
        return JSONResponse(
            {
                "source": "cached_outputs",
                "note": f"Directory '{data_dir}' not found; loaded pre-generated NH-753B audit report.",
                "project": "NH-753B (Sagbara-Netrang)",
                "observations": observations,
                "chainage_spans": _default_chainage_spans(),
            }
        )

    obs_list, spans = run_full_audit_with_context(
        str(target_path), use_ai=use_ai, use_vision=use_vision
    )
    return JSONResponse(
        {
            "source": "live_scan",
            "project": "NH-753B (Sagbara-Netrang)",
            "observations": [o.model_dump() for o in obs_list],
            "chainage_spans": spans,
        }
    )


async def export_pdf(request):
    body = await request.json()
    raw_obs = body.get("observations", [])
    project_name = body.get("project_name", "NH-753B (Sagbara-Netrang)")
    obs_models = [AuditObservation(**o) for o in raw_obs]
    pdf_bytes = generate_pdf_report(obs_models, project_name=project_name)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="NH753B_Official_Appraisal_Memo.pdf"'
        },
    )


async def spa_index(request):
    index_file = FRONTEND_DIST / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return JSONResponse(
        {"error": "Frontend build not found. Run 'npm run build' in frontend/."},
        status_code=404,
    )


routes = [
    Route("/api/health", health, methods=["GET"]),
    Route("/api/sample-report", sample_report, methods=["GET"]),
    Route("/api/audit", run_audit, methods=["POST"]),
    Route("/api/export/pdf", export_pdf, methods=["POST"]),
]

if (FRONTEND_DIST / "assets").exists():
    routes.append(
        Mount("/assets", app=StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")
    )

routes.append(Route("/{path:path}", spa_index, methods=["GET"]))

app = Starlette(routes=routes)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
