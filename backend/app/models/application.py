from datetime import datetime
import uuid
from typing import List, Optional
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


class JobApplication(Base):
    __tablename__ = "job_applications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id: Mapped[str] = mapped_column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    resume_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True)

    company_name: Mapped[str] = mapped_column(String(200), nullable=False)
    job_title: Mapped[str] = mapped_column(String(250), nullable=False)
    location_text: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)

    recipient_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    hr_source_page: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    hr_verification_status: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    application_method: Mapped[str] = mapped_column(String(50), nullable=False)
    application_url: Mapped[Optional[str]] = mapped_column(String(1000), nullable=True)

    email_subject: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    email_body: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    cover_letter: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    attachment_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    ai_match_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    approval_status: Mapped[str] = mapped_column(String(50), default="pending_review", nullable=False, index=True)
    sending_status: Mapped[str] = mapped_column(String(50), default="draft", nullable=False, index=True)
    application_status: Mapped[str] = mapped_column(String(50), default="ready_to_apply", nullable=False, index=True)
    status_updated_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    status_source: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    external_confirmed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    employer_viewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    user_status: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    interview_date: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    follow_up_date: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    gmail_message_id: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    idempotency_key: Mapped[Optional[str]] = mapped_column(String(100), unique=True, nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    submitted_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User")
    job = relationship("Job")
    resume = relationship("Resume")
    approvals: Mapped[List["EmailApproval"]] = relationship("EmailApproval", back_populates="application", cascade="all, delete-orphan")
    audits: Mapped[List["ApplicationAudit"]] = relationship("ApplicationAudit", back_populates="application", cascade="all, delete-orphan")
    status_events: Mapped[List["ApplicationStatusEvent"]] = relationship("ApplicationStatusEvent", back_populates="application", cascade="all, delete-orphan")
    notifications: Mapped[List["ApplicationNotification"]] = relationship("ApplicationNotification", back_populates="application", cascade="all, delete-orphan")


class EmailApproval(Base):
    __tablename__ = "email_approvals"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    application_id: Mapped[str] = mapped_column(String(36), ForeignKey("job_applications.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id: Mapped[str] = mapped_column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)

    token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    recipient_email: Mapped[str] = mapped_column(String(255), nullable=False)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    attachment_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)

    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    approved_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    rejected_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    used_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    is_invalidated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    application = relationship("JobApplication", back_populates="approvals")


class ApplicationAudit(Base):
    __tablename__ = "application_audits"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    application_id: Mapped[str] = mapped_column(String(36), ForeignKey("job_applications.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)
    result: Mapped[str] = mapped_column(String(50), nullable=False)
    details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    error_info: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    application = relationship("JobApplication", back_populates="audits")


class ApplicationStatusEvent(Base):
    __tablename__ = "application_status_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    application_id: Mapped[str] = mapped_column(String(36), ForeignKey("job_applications.id", ondelete="CASCADE"), nullable=False, index=True)
    previous_status: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    new_status: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    event_type: Mapped[str] = mapped_column(String(80), nullable=False)
    update_source: Mapped[str] = mapped_column(String(50), nullable=False)  # candidate | admin_manual | recruiter_manual | ats_webhook | email_delivery | system
    updated_by_user_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    updated_by_role: Mapped[str] = mapped_column(String(40), default="system", nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    evidence_ref: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)

    application = relationship("JobApplication", back_populates="status_events")


class ApplicationNotification(Base):
    __tablename__ = "application_notifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    application_id: Mapped[str] = mapped_column(String(36), ForeignKey("job_applications.id", ondelete="CASCADE"), nullable=False, index=True)
    status_event_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("application_status_events.id", ondelete="SET NULL"), nullable=True)

    recipient_email: Mapped[str] = mapped_column(String(255), nullable=False)
    notification_type: Mapped[str] = mapped_column(String(60), nullable=False)
    title: Mapped[str] = mapped_column(String(250), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)

    delivery_status: Mapped[str] = mapped_column(String(40), default="pending", nullable=False)  # sent | logged_no_smtp | skipped_preference | failed
    provider_message_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    retry_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    sent_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)

    application = relationship("JobApplication", back_populates="notifications")


class NotificationPreference(Base):
    __tablename__ = "notification_preferences"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    email_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    in_app_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notify_on_submitted: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notify_on_under_review: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notify_on_shortlisted: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notify_on_interview: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notify_on_decision: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
