from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
import time
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.core.logging import logger
from app.db.session import get_db
from app.models.user import User, SavedJob, JobAlert
from app.models.job import Job
from app.schemas.auth import (
    UserRegister,
    UserLogin,
    UserResponse,
    TokenResponse,
    UserProfileUpdate,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    SavedJobItem,
    JobAlertCreate,
    JobAlertUpdate,
    JobAlertItem,
)
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
    get_current_user
)

router = APIRouter()

_AUTH_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)


def _enforce_rate_limit(request: Request, action: str, max_requests: int = 20, window_seconds: int = 60) -> None:
    client_ip = request.client.host if request.client else "unknown"
    key = f"{action}:{client_ip}"
    now = time.monotonic()
    q = _AUTH_RATE_BUCKETS[key]
    while q and now - q[0] > window_seconds:
        q.popleft()
    if len(q) >= max_requests:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many authentication attempts. Please wait a minute and try again.",
        )
    q.append(now)


ALLOWED_REGISTRATION_SOURCES = {"website", "mobile", "referral", "campaign", "direct"}


@router.post("/register", response_model=TokenResponse)
def register(user_in: UserRegister, request: Request, db: Session = Depends(get_db)):
    _enforce_rate_limit(request, "register", max_requests=15, window_seconds=60)
    existing = db.query(User).filter(User.email == user_in.email.lower().strip()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists"
        )
    
    raw_source = (user_in.registration_source or "website").strip().lower()
    reg_source = raw_source if raw_source in ALLOWED_REGISTRATION_SOURCES else "website"
    now = datetime.now(timezone.utc).replace(tzinfo=None)

    hashed = hash_password(user_in.password)
    user = User(
        name=user_in.name.strip(),
        email=user_in.email.lower().strip(),
        hashed_password=hashed,
        role=user_in.role or "candidate",
        signup_method="email_password",
        registration_source=reg_source,
        campaign_attribution=(user_in.campaign_attribution or "").strip()[:200] or None,
        email_verified=False,
        account_status="active",
        last_login_at=now,
        preferred_roles=user_in.preferred_roles,
        preferred_cities=user_in.preferred_cities
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(
        data={"sub": user.id, "email": user.email, "role": user.role}
    )
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse.model_validate(user)
    )

@router.post("/login", response_model=TokenResponse)
def login(creds: UserLogin, request: Request, db: Session = Depends(get_db)):
    _enforce_rate_limit(request, "login", max_requests=25, window_seconds=60)
    user = db.query(User).filter(User.email == creds.email.lower().strip()).first()
    if not user or not verify_password(creds.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )

    if (user.account_status or "active").lower() == "suspended":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been suspended. Please contact support."
        )

    user.last_login_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()

    ttl = timedelta(days=7) if creds.remember_me else timedelta(hours=12)
    token = create_access_token(
        data={"sub": user.id, "email": user.email, "role": user.role},
        expires_delta=ttl,
    )
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse.model_validate(user)
    )

@router.get("/me", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)

@router.put("/me", response_model=UserResponse)
def update_profile(
    updates: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if updates.name is not None:
        current_user.name = updates.name.strip()
    if updates.preferred_roles is not None:
        current_user.preferred_roles = updates.preferred_roles
    if updates.preferred_cities is not None:
        current_user.preferred_cities = updates.preferred_cities
    if updates.skills is not None:
        current_user.skills = updates.skills

    db.commit()
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)

@router.post("/forgot-password")
def forgot_password(req: ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)):
    _enforce_rate_limit(request, "forgot_pwd", max_requests=10, window_seconds=60)
    user = db.query(User).filter(User.email == req.email.lower().strip()).first()
    if user:
        _ = create_access_token(
            data={"sub": user.id, "action": "reset_pwd"},
            expires_delta=timedelta(hours=1),
        )
        logger.info(f"Password reset requested for user_id={user.id} (token generated; configure email delivery to dispatch)")

    return {
        "message": "If an account exists with this email, a password reset link has been dispatched."
    }

@router.post("/reset-password")
def reset_password(req: ResetPasswordRequest, db: Session = Depends(get_db)):
    payload = decode_access_token(req.token)
    if not payload or payload.get("action") != "reset_pwd" or "sub" not in payload:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token"
        )

    user = db.query(User).filter(User.id == payload["sub"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.hashed_password = hash_password(req.new_password)
    db.commit()
    return {"message": "Password updated successfully. You can now sign in with your new password."}

@router.get("/saved-jobs", response_model=List[SavedJobItem])
def get_saved_jobs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    saved = db.query(SavedJob).filter(SavedJob.user_id == current_user.id).order_by(SavedJob.created_at.desc()).all()
    return saved

@router.post("/saved-jobs/{job_id}", response_model=SavedJobItem)
def save_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    existing = db.query(SavedJob).filter(
        SavedJob.user_id == current_user.id,
        SavedJob.job_id == job_id
    ).first()
    if existing:
        return existing

    saved = SavedJob(user_id=current_user.id, job_id=job_id)
    db.add(saved)
    db.commit()
    db.refresh(saved)
    return saved

@router.delete("/saved-jobs/{job_id}")
def unsave_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    existing = db.query(SavedJob).filter(
        SavedJob.user_id == current_user.id,
        SavedJob.job_id == job_id
    ).first()
    if existing:
        db.delete(existing)
        db.commit()
    return {"message": "Job removed from saved list"}


def _count_matching_jobs(db: Session, alert: JobAlert) -> int:
    q = db.query(Job).filter(Job.status == "open", Job.deleted_at.is_(None))
    if alert.query:
        pattern = f"%{alert.query.strip()}%"
        q = q.filter(Job.title.ilike(pattern) | Job.description.ilike(pattern))
    if alert.city:
        q = q.filter(func.lower(Job.city) == alert.city.strip().lower())
    if alert.work_mode:
        q = q.filter(func.lower(Job.work_mode) == alert.work_mode.strip().lower())
    if alert.fresher_only:
        q = q.filter(Job.fresher_eligible.is_(True))
    return q.count()


def _serialize_alert(db: Session, alert: JobAlert) -> JobAlertItem:
    return JobAlertItem(
        id=alert.id,
        title=alert.title,
        query=alert.query,
        city=alert.city,
        work_mode=alert.work_mode,
        fresher_only=alert.fresher_only,
        frequency=alert.frequency,
        is_active=alert.is_active,
        matched_jobs_count=_count_matching_jobs(db, alert),
        created_at=alert.created_at,
    )


@router.get("/alerts", response_model=List[JobAlertItem])
def list_job_alerts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    alerts = (
        db.query(JobAlert)
        .filter(JobAlert.user_id == current_user.id)
        .order_by(JobAlert.created_at.desc())
        .all()
    )
    return [_serialize_alert(db, a) for a in alerts]


@router.post("/alerts", response_model=JobAlertItem)
def create_job_alert(
    payload: JobAlertCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Alert title is required")
    freq = payload.frequency.lower() if payload.frequency else "daily"
    if freq not in {"instant", "daily", "weekly"}:
        freq = "daily"
    alert = JobAlert(
        user_id=current_user.id,
        title=title,
        query=payload.query.strip() if payload.query else None,
        city=payload.city.strip() if payload.city else None,
        work_mode=payload.work_mode.strip() if payload.work_mode else None,
        fresher_only=payload.fresher_only,
        frequency=freq,
        is_active=True,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return _serialize_alert(db, alert)


@router.patch("/alerts/{alert_id}", response_model=JobAlertItem)
def update_job_alert(
    alert_id: str,
    payload: JobAlertUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    alert = db.query(JobAlert).filter(JobAlert.id == alert_id, JobAlert.user_id == current_user.id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Job alert not found")
    if payload.is_active is not None:
        alert.is_active = payload.is_active
    if payload.frequency in {"instant", "daily", "weekly"}:
        alert.frequency = payload.frequency
    db.commit()
    db.refresh(alert)
    return _serialize_alert(db, alert)


@router.delete("/alerts/{alert_id}")
def delete_job_alert(
    alert_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    alert = db.query(JobAlert).filter(JobAlert.id == alert_id, JobAlert.user_id == current_user.id).first()
    if alert:
        db.delete(alert)
        db.commit()
    return {"message": "Job alert deleted"}


@router.get("/alerts/feed")
def get_alerts_feed(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    saved_count = db.query(SavedJob).filter(SavedJob.user_id == current_user.id).count()
    active_alerts = (
        db.query(JobAlert)
        .filter(JobAlert.user_id == current_user.id, JobAlert.is_active.is_(True))
        .order_by(JobAlert.created_at.desc())
        .limit(5)
        .all()
    )
    items = [_serialize_alert(db, a).model_dump(mode="json") for a in active_alerts]
    return {
        "saved_jobs_count": saved_count,
        "active_alerts_count": len(items),
        "total_matched_jobs": sum(i["matched_jobs_count"] for i in items),
        "alerts": items,
    }
