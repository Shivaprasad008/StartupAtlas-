from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.application import JobApplication
from app.models.job import Job
from app.models.user import User
from app.schemas.applications import (
    ApplicationDraftUpdate,
    ApplicationPrepareRequest,
    ApplicationResponse,
    ApplicationsDashboardResponse,
    ApprovalDecisionRequest,
    HRContactResolution,
    SendConfirmationResponse,
)
from app.services.application_service import (
    ApplicationTrackingService,
    HRContactVerificationService,
)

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
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ApplicationTrackingService.get_dashboard(db, current_user)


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
