from typing import Literal, Optional, List
from pydantic import BaseModel, Field


class EvidenceRef(BaseModel):
    document_name: str
    section_or_sheet: Optional[str] = None
    page_or_row: str
    extracted_value: str


class AuditObservation(BaseModel):
    id: str
    category: Literal[
        "Technical Validation (IRC/MoRTH)",
        "Technical Schedule Validation",
        "Cross-Document Consistency",
        "BOQ & Cost Arithmetic",
        "Package Completeness",
        "Engineering Drawing (Vision)"
    ]
    severity: Literal["Critical", "Major", "Minor", "Advisory"]
    title: str
    description: str
    evidences: List[EvidenceRef]
    code_clause: Optional[str] = None
    suggested_action: str
    review_status: Literal[
        "Pending Officer Review", "Approved", "Flagged", "Dismissed"
    ] = "Pending Officer Review"
    disclaimer: str = Field(
        default="Machine-generated finding — requires verification by NHAI Appraisal Officer."
    )