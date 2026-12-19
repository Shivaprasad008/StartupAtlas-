from typing import List, Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import get_current_user, get_optional_current_user
from app.db.session import get_db
from app.models.application import ApplicationStatusEvent, JobApplication
from app.models.job import Job
from app.models.user import User
from app.schemas.applications import (
    ApplicationDraftUpdate,
    ApplicationPrepareRequest,
    ApplicationResponse,
    ApplicationsDashboardResponse,
    ApplicationStatusEventItem,
    ApprovalDecisionRequest,
    ATSWebhookEventRequest,
    EmployerStatusUpdateRequest,
    ExternalConfirmRequest,
    HRContactResolution,
    NotificationPreferenceSchema,
    NotificationsFeedResponse,
    SendConfirmationResponse,
)
from app.services.application_service import (
    ApplicationTrackingService,
    HRContactVerificationService,
)
from app.services.notification_service import ApplicationNotificationService

router = APIRouter()


@router.get("/hr-contact/{job_id}", response_model=HRContactResolution)
def resolve_hr_contact(
    job_id: str,
    custom_hr_email: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.query(Job).filter(Job.id == job_id, Job.deleted_at.is_(None)).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    return HRContactVerificationService.resolve_for_job(db, job, custom_hr_email)


@router.post("/prepare", response_model=ApplicationResponse)
def prepare_application(
    payload: ApplicationPrepareRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ApplicationTrackingService.prepare_application(db, current_user, payload)


@router.put("/{application_id}/draft", response_model=ApplicationResponse)
def update_application_draft(
    application_id: str,
    payload: ApplicationDraftUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ApplicationTrackingService.update_draft(db, current_user, application_id, payload)


@router.post("/{application_id}/request-confirmation", response_model=SendConfirmationResponse)
async def request_application_confirmation(
    application_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await ApplicationTrackingService.request_confirmation(db, current_user, application_id)


@router.post("/{application_id}/decision", response_model=ApplicationResponse)
async def decide_application(
    application_id: str,
    payload: ApprovalDecisionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await ApplicationTrackingService.process_approval_decision(
        db=db,
        user=current_user,
        app_id=application_id,
        decision=payload.decision,
        raw_token=payload.token,
    )


@router.get("", response_model=ApplicationsDashboardResponse)
def list_my_applications(
    q: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    sort: str = Query("newest"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ApplicationTrackingService.get_dashboard(db, current_user, q=q, status=status, sort=sort)


@router.get("/notifications/feed", response_model=NotificationsFeedResponse)
def get_notifications_feed(
    limit: int = Query(30, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ApplicationNotificationService.get_feed(db, current_user.id, limit=limit)


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ApplicationNotificationService.mark_read(db, current_user.id, notification_id)
    return {"success": True}


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ApplicationNotificationService.mark_all_read(db, current_user.id)
    return {"success": True}


@router.get("/notifications/preferences", response_model=NotificationPreferenceSchema)
def get_notification_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pref = ApplicationNotificationService.get_or_create_preferences(db, current_user.id)
    return NotificationPreferenceSchema.model_validate(pref)


@router.put("/notifications/preferences", response_model=NotificationPreferenceSchema)
def update_notification_preferences(
    payload: NotificationPreferenceSchema,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pref = ApplicationNotificationService.update_preferences(db, current_user.id, payload)
    return NotificationPreferenceSchema.model_validate(pref)


@router.get("/admin/all", response_model=List[ApplicationResponse])
def admin_list_all_applications(
    q: Optional[str] = Query(None),
    x_admin_key: Optional[str] = Header(None),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    is_admin = (x_admin_key and x_admin_key == settings.ADMIN_API_KEY) or (
        current_user is not None and current_user.role in ("admin", "recruiter")
    )
    if not is_admin:
        raise HTTPException(status_code=403, detail="Admin or recruiter authorization required.")
    query = db.query(JobApplication).order_by(JobApplication.updated_at.desc())
    rows = query.limit(100).all()
    if q and q.strip():
        term = q.strip().lower()
        rows = [r for r in rows if term in r.company_name.lower() or term in r.job_title.lower()]
    return [ApplicationResponse.model_validate(r) for r in rows]


@router.post("/webhooks/ats")
def receive_ats_webhook(
    payload: ATSWebhookEventRequest,
    x_webhook_secret: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    expected = settings.ATS_WEBHOOK_SECRET or settings.ADMIN_API_KEY
    if not x_webhook_secret or x_webhook_secret != expected:
        raise HTTPException(status_code=403, detail="Invalid ATS webhook secret.")

    app_row: Optional[JobApplication] = None
    if payload.application_id:
        app_row = db.query(JobApplication).filter(JobApplication.id == payload.application_id).first()
    elif payload.candidate_email and payload.job_id:
        user = db.query(User).filter(User.email == payload.candidate_email).first()
        if user:
            app_row = (
                db.query(JobApplication)
                .filter(JobApplication.user_id == user.id, JobApplication.job_id == payload.job_id)
                .first()
            )
    if not app_row:
        raise HTTPException(status_code=404, detail="Target application not found.")

    owner = db.query(User).filter(User.id == app_row.user_id).first()
    event = ApplicationTrackingService.record_status_change(
        db=db,
        app=app_row,
        new_status=payload.new_status,
        update_source="ats_webhook",
        updated_by_role="ats_integration",
        notes=payload.notes or "Verified ATS webhook status update.",
        evidence_ref=payload.evidence_ref,
        interview_date=payload.interview_date,
        notify_user=owner,
        commit=True,
    )
    return {"success": True, "application_id": app_row.id, "event_id": event.id, "new_status": event.new_status}


ALLOWED_USER_STATUSES = {
    "Interested",
    "Saved",
    "Ready to Apply",
    "Applied",
    "Email Sent",
    "Under Review",
    "Shortlisted",
    "Interview Scheduled",
    "Rejected",
    "Offer Received",
}


class ApplicationStatusUpdateRequest(BaseModel):
    user_status: Optional[str] = None
    interview_date: Optional[str] = None
    follow_up_date: Optional[str] = None
    notes: Optional[str] = None


@router.post("/{application_id}/status")
def update_application_status(
    application_id: str,
    payload: ApplicationStatusUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    app_row = (
        db.query(JobApplication)
        .filter(JobApplication.id == application_id, JobApplication.user_id == current_user.id)
        .first()
    )
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found.")
    if payload.user_status is not None:
        if payload.user_status not in ALLOWED_USER_STATUSES:
            raise HTTPException(status_code=400, detail="Unsupported application status.")
        app_row.user_status = payload.user_status
    if payload.interview_date is not None:
        app_row.interview_date = payload.interview_date
    if payload.follow_up_date is not None:
        app_row.follow_up_date = payload.follow_up_date
    if payload.notes is not None:
        app_row.notes = payload.notes
    db.commit()
    db.refresh(app_row)
    return {
        "id": app_row.id,
        "user_status": app_row.user_status,
        "interview_date": app_row.interview_date,
        "follow_up_date": app_row.follow_up_date,
        "notes": app_row.notes,
    }


@router.get("/{application_id}", response_model=ApplicationResponse)
def get_application_detail(
    application_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    app_row = (
        db.query(JobApplication)
        .filter(JobApplication.id == application_id, JobApplication.user_id == current_user.id)
        .first()
    )
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found.")
    return ApplicationResponse.model_validate(app_row)


@router.get("/{application_id}/timeline", response_model=List[ApplicationStatusEventItem])
def get_application_timeline(
    application_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    app_row = (
        db.query(JobApplication)
        .filter(JobApplication.id == application_id, JobApplication.user_id == current_user.id)
        .first()
    )
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found.")
    events = (
        db.query(ApplicationStatusEvent)
        .filter(ApplicationStatusEvent.application_id == application_id)
        .order_by(ApplicationStatusEvent.created_at.asc())
        .all()
    )
    return [ApplicationStatusEventItem.model_validate(e) for e in events]


@router.post("/{application_id}/confirm-external", response_model=ApplicationResponse)
def confirm_external_application(
    application_id: str,
    payload: ExternalConfirmRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    app_row = ApplicationTrackingService.confirm_external_submission(
        db=db,
        user=current_user,
        app_id=application_id,
        submitted=payload.submitted,
        notes=payload.notes,
    )
    return ApplicationResponse.model_validate(app_row)


@router.post("/{application_id}/withdraw", response_model=ApplicationResponse)
def withdraw_my_application(
    application_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    app_row = ApplicationTrackingService.withdraw_application(db=db, user=current_user, app_id=application_id)
    return ApplicationResponse.model_validate(app_row)


@router.post("/{application_id}/employer-status", response_model=ApplicationResponse)
def update_employer_application_status(
    application_id: str,
    payload: EmployerStatusUpdateRequest,
    x_admin_key: Optional[str] = Header(None),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    is_admin = bool(x_admin_key and x_admin_key == settings.ADMIN_API_KEY)
    is_privileged_user = current_user is not None and current_user.role in ("admin", "recruiter")
    if not (is_admin or is_privileged_user):
        raise HTTPException(
            status_code=403,
            detail="Only authorized recruiters or StartupAtlas administrators can record verified employer status updates.",
        )

    app_row = db.query(JobApplication).filter(JobApplication.id == application_id).first()
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found.")

    owner = db.query(User).filter(User.id == app_row.user_id).first()
    role_label = "admin" if is_admin or (current_user and current_user.role == "admin") else "recruiter"
    source_label = "admin_manual" if role_label == "admin" else "recruiter_manual"

    ApplicationTrackingService.record_status_change(
        db=db,
        app=app_row,
        new_status=payload.new_status,
        update_source=source_label,
        updated_by_user_id=current_user.id if current_user else None,
        updated_by_role=role_label,
        notes=payload.notes,
        evidence_ref=payload.evidence_ref,
        interview_date=payload.interview_date,
        notify_user=owner,
        commit=True,
    )
    db.refresh(app_row)
    return ApplicationResponse.model_validate(app_row)


@router.delete("/{application_id}")
def delete_application(
    application_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    app_row = (
        db.query(JobApplication)
        .filter(JobApplication.id == application_id, JobApplication.user_id == current_user.id)
        .first()
    )
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found.")
    db.delete(app_row)
    db.commit()
    return {"success": True, "message": "Application removed."}
