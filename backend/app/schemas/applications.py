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


class ApplicationStatusEventItem(BaseModel):
    id: str
    application_id: str
    previous_status: Optional[str] = None
    new_status: str
    event_type: str
    update_source: str
    updated_by_user_id: Optional[str] = None
    updated_by_role: str = "system"
    notes: Optional[str] = None
    evidence_ref: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ApplicationNotificationItem(BaseModel):
    id: str
    user_id: str
    application_id: str
    status_event_id: Optional[str] = None
    recipient_email: str
    notification_type: str
    title: str
    message: str
    is_read: bool
    delivery_status: str
    provider_message_id: Optional[str] = None
    retry_count: int = 0
    error_details: Optional[str] = None
    sent_at: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class NotificationPreferenceSchema(BaseModel):
    email_enabled: bool = True
    in_app_enabled: bool = True
    notify_on_submitted: bool = True
    notify_on_under_review: bool = True
    notify_on_shortlisted: bool = True
    notify_on_interview: bool = True
    notify_on_decision: bool = True

    model_config = {"from_attributes": True}


class NotificationsFeedResponse(BaseModel):
    unread_count: int
    total: int
    items: List[ApplicationNotificationItem] = Field(default_factory=list)


class ExternalConfirmRequest(BaseModel):
    submitted: bool = True
    notes: Optional[str] = None


class EmployerStatusUpdateRequest(BaseModel):
    new_status: str
    notes: Optional[str] = None
    interview_date: Optional[str] = None
    evidence_ref: Optional[str] = None


class ATSWebhookEventRequest(BaseModel):
    application_id: Optional[str] = None
    candidate_email: Optional[str] = None
    job_id: Optional[str] = None
    new_status: str
    evidence_ref: Optional[str] = None
    interview_date: Optional[str] = None
    notes: Optional[str] = None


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
    application_status: str = "ready_to_apply"
    status_updated_at: Optional[datetime] = None
    status_source: Optional[str] = None
    external_confirmed_at: Optional[datetime] = None
    employer_viewed_at: Optional[datetime] = None
    user_status: Optional[str] = None
    interview_date: Optional[str] = None
    follow_up_date: Optional[str] = None
    notes: Optional[str] = None
    gmail_message_id: Optional[str] = None
    error_message: Optional[str] = None
    submitted_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    audits: List[ApplicationAuditItem] = Field(default_factory=list)
    status_events: List[ApplicationStatusEventItem] = Field(default_factory=list)
    notifications: List[ApplicationNotificationItem] = Field(default_factory=list)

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
    saved_count: int = 0
    ready_to_apply_count: int = 0
    submitted_count: int = 0
    viewed_count: int = 0
    under_review_count: int = 0
    shortlisted_count: int = 0
    interview_count: int = 0
    offer_count: int = 0
    selected_count: int = 0
    withdrawn_count: int = 0
    unread_notifications_count: int = 0
    items: List[ApplicationResponse] = Field(default_factory=list)
