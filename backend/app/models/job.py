from datetime import datetime
import uuid
from typing import Optional
from sqlalchemy import String, Integer, Float, DateTime, Boolean, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base, utcnow


def generate_uuid() -> str:
    return str(uuid.uuid4())


class Job(Base):
    __tablename__ = "jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    company_id: Mapped[str] = mapped_column(String(36), ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True)
    industry_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("industries.id"), nullable=True)
    source_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("data_sources.id", ondelete="SET NULL"), nullable=True)
    external_job_id: Mapped[Optional[str]] = mapped_column(String(200), nullable=True, index=True)
    source_platform: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    title: Mapped[str] = mapped_column(String(250), nullable=False, index=True)
    department: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    role_category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    responsibilities: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    required_qualifications: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    preferred_qualifications: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    education_requirements: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    certifications: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    work_authorization: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    required_skills: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    preferred_skills: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    experience_min: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    experience_max: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    experience_label: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    fresher_eligible: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True, index=True)
    internship_eligible: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    eligibility_label: Mapped[str] = mapped_column(String(50), default="Eligibility Unclear", index=True)

    employment_type: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    work_mode: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)

    city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    state: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    country: Mapped[str] = mapped_column(String(100), default="India")
    location_text: Mapped[Optional[str]] = mapped_column(String(250), nullable=True)

    salary_min: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    salary_max: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    salary_currency: Mapped[str] = mapped_column(String(10), default="INR")
    salary_period: Mapped[str] = mapped_column(String(20), default="annual")

    posted_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    source_publication_date: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    application_deadline: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    first_seen_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    last_verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    last_successful_verification: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    application_url: Mapped[Optional[str]] = mapped_column(String(1000), nullable=True)
    job_details_url: Mapped[Optional[str]] = mapped_column(String(1000), nullable=True)
    source_url: Mapped[Optional[str]] = mapped_column(String(1000), nullable=True)

    status: Mapped[str] = mapped_column(String(50), default="open", index=True)

    lifecycle_status: Mapped[str] = mapped_column(String(50), default="live", index=True)
    consecutive_missing_syncs: Mapped[int] = mapped_column(Integer, default=0)
    source_status: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    expired_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    expiration_reason: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)

    verification_status: Mapped[str] = mapped_column(String(50), default="Pending Manual Review", index=True)
    verification_error_details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    data_confidence: Mapped[str] = mapped_column(String(50), default="medium")

    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    company = relationship("Company", back_populates="jobs")
    industry = relationship("Industry", back_populates="jobs")
    skills = relationship("JobSkill", back_populates="job", cascade="all, delete-orphan")
    verifications = relationship("JobVerification", back_populates="job", cascade="all, delete-orphan")
    audit_logs = relationship("JobAuditLog", back_populates="job", cascade="all, delete-orphan")


class Skill(Base):
    __tablename__ = "skills"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    job_skills = relationship("JobSkill", back_populates="skill")


class JobSkill(Base):
    __tablename__ = "job_skills"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    job_id: Mapped[str] = mapped_column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)
    skill_id: Mapped[str] = mapped_column(String(36), ForeignKey("skills.id", ondelete="CASCADE"), nullable=False)
    is_required: Mapped[bool] = mapped_column(Boolean, default=True)

    job = relationship("Job", back_populates="skills")
    skill = relationship("Skill", back_populates="job_skills")


class JobVerification(Base):
    __tablename__ = "job_verifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    job_id: Mapped[str] = mapped_column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    checked_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    status_found: Mapped[str] = mapped_column(String(50), nullable=False)
    http_status_code: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    response_time_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    final_url: Mapped[Optional[str]] = mapped_column(String(1000), nullable=True)
    error_type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    job = relationship("Job", back_populates="verifications")


class JobAuditLog(Base):
    __tablename__ = "job_audit_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    job_id: Mapped[str] = mapped_column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    admin_user: Mapped[str] = mapped_column(String(100), default="admin", nullable=False)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    field_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    old_value: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    new_value: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)

    job = relationship("Job", back_populates="audit_logs")
