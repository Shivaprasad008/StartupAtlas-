from datetime import datetime
import uuid
from typing import Optional
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base, utcnow


def generate_uuid() -> str:
    return str(uuid.uuid4())


class NationalStartupRegister(Base):
    """
    Discovery-layer register for licensed national startup feeds (e.g., Indian Startup Map,
    Startup India, MCA, T-Hub, YC, Mapping HYD). Kept separate from the verified `companies`
    directory so unverified, dormant, or district-only records never pollute exact map pins.
    """

    __tablename__ = "national_startup_register"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    company_name: Mapped[str] = mapped_column(String(250), nullable=False, index=True)
    legal_name: Mapped[Optional[str]] = mapped_column(String(250), nullable=True)
    cin: Mapped[Optional[str]] = mapped_column(String(30), nullable=True, index=True)
    dpiit_number: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    dpiit_recognized: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)

    website_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    normalized_domain: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    industry: Mapped[Optional[str]] = mapped_column(String(120), nullable=True, index=True)
    stage_classification: Mapped[Optional[str]] = mapped_column(String(60), nullable=True, index=True)
    operating_status: Mapped[str] = mapped_column(String(40), default="verification_required", nullable=False, index=True)

    state: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    district: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    locality: Mapped[Optional[str]] = mapped_column(String(150), nullable=True, index=True)
    location_precision: Mapped[str] = mapped_column(String(40), default="district_only", nullable=False, index=True)
    # street_level | locality_level | district_only | unplaced
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    source_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    source_record_id: Mapped[Optional[str]] = mapped_column(String(150), nullable=True)
    source_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    source_snapshot_date: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)

    promoted_company_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("companies.id", ondelete="SET NULL"), nullable=True, index=True
    )
    verification_status: Mapped[str] = mapped_column(String(40), default="unverified", nullable=False, index=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)
