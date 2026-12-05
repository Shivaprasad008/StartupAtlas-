from datetime import datetime
import uuid
from typing import Optional
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


class JobRecommendation(Base):
    __tablename__ = "job_recommendations"
    __table_args__ = (UniqueConstraint("user_id", "job_id", name="uq_user_job_recommendation"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id: Mapped[str] = mapped_column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True)

    match_score: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    match_category: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    mandatory_eligible: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    mandatory_gaps_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    skills_matched_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    skills_missing_required_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    skills_missing_preferred_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    score_breakdown_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reasons_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    learning_suggestions_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    experience_compatibility: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    education_compatibility: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    location_compatibility: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    alternative_role_reason: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)

    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)
    recommended_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User")
    job = relationship("Job")
