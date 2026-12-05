from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class GmailStatusResponse(BaseModel):
    connected: bool
    oauth_configured: bool
    gmail_address: Optional[str] = None
    status: str = "disconnected"
    scopes: Optional[str] = None
    last_authorized_at: Optional[datetime] = None
    last_error: Optional[str] = None


class GmailAuthUrlResponse(BaseModel):
    auth_url: str


class HRContactResolution(BaseModel):
    available: bool
    hr_email: Optional[str] = None
    company_domain: Optional[str] = None
    source_page: Optional[str] = None
    verification_method: Optional[str] = None
    verification_status: str  # verified, unverified, unavailable
    application_method: str   # email_application, official_ats_application
    message: str


class ApplicationPrepareRequest(BaseModel):
    job_id: str
    resume_id: Optional[str] = None
    custom_hr_email: Optional[str] = None
    cover_letter: Optional[str] = None


class ApplicationDraftUpdate(BaseModel):
    email_subject: Optional[str] = None
    email_body: Optional[str] = None
    cover_letter: Optional[str] = None
    resume_id: Optional[str] = None
    recipient_email: Optional[str] = None


class ApplicationAuditItem(BaseModel):
    id: str
    event_type: str
    result: str
    details: Optional[str] = None
    error_info: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ApplicationResponse(BaseModel):
    id: str
    user_id: str
    job_id: str
    resume_id: Optional[str] = None
    company_name: str
    job_title: str
    location_text: Optional[str] = None
    recipient_email: Optional[str] = None
    hr_source_page: Optional[str] = None
    hr_verification_status: Optional[str] = None
    application_method: str
    application_url: Optional[str] = None
    email_subject: Optional[str] = None
    email_body: Optional[str] = None
    cover_letter: Optional[str] = None
    attachment_hash: Optional[str] = None
    ai_match_score: Optional[float] = None
    approval_status: str
    sending_status: str
    gmail_message_id: Optional[str] = None
    error_message: Optional[str] = None
    submitted_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    audits: List[ApplicationAuditItem] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class SendConfirmationResponse(BaseModel):
    application_id: str
    sending_status: str
    approval_status: str
    confirmation_sent_to: str
    expires_at: datetime
    message: str


class ApprovalDecisionRequest(BaseModel):
    token: Optional[str] = None
    decision: str  # approve | reject


class ApplicationsDashboardResponse(BaseModel):
    total_applications: int
    draft_count: int
    awaiting_confirmation_count: int
    approved_count: int
    sent_count: int
    failed_count: int
    rejected_count: int
    ats_opened_count: int
    items: List[ApplicationResponse] = Field(default_factory=list)
