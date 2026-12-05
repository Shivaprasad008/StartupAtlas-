from datetime import datetime
import uuid
from typing import Optional
from sqlalchemy import DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base, utcnow


def generate_uuid() -> str:
    return str(uuid.uuid4())


class StateSyncCoverage(Base):
    __tablename__ = "state_sync_coverage"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    state_name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    code: Mapped[str] = mapped_column(String(10), nullable=False)
    region_type: Mapped[str] = mapped_column(String(30), nullable=False)  # state | union_territory
    cities_searched_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    queries_completed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    queries_failed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_jobs_discovered: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    live_jobs_verified: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    fresher_jobs: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    office_jobs: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    companies_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    coverage_target: Mapped[int] = mapped_column(Integer, default=10, nullable=False)

    last_successful_sync: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    last_attempt_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    sync_status: Mapped[str] = mapped_column(String(40), default="pending", nullable=False, index=True)
    # pending | searching | completed | zero_results | failed
    error_details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)
