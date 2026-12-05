from datetime import datetime
import uuid
from typing import Optional
from sqlalchemy import DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base, utcnow


def generate_uuid() -> str:
    return str(uuid.uuid4())


class CompanyOfficeLocation(Base):
    __tablename__ = "company_office_locations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    company_id: Mapped[str] = mapped_column(String(36), ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True)
    office_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    office_type: Mapped[str] = mapped_column(String(40), default="headquarters", nullable=False, index=True)
    # headquarters | registered_office | branch | operating_office

    address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    complete_address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    building_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    street: Mapped[Optional[str]] = mapped_column(String(250), nullable=True)
    locality: Mapped[Optional[str]] = mapped_column(String(150), nullable=True, index=True)
    city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    district: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    state: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    postal_code: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    country: Mapped[str] = mapped_column(String(100), default="India", nullable=False)

    google_place_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    location_accuracy: Mapped[str] = mapped_column(String(50), default="city_only", nullable=False, index=True)
    # exact_building | verified_street | approximate_locality | city_only | address_unavailable | awaiting_verification

    source_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    source_type: Mapped[Optional[str]] = mapped_column(String(60), nullable=True)
    verification_status: Mapped[str] = mapped_column(String(40), default="pending_verification", nullable=False, index=True)
    # verified | pending_verification | unverified | geocoding_failed

    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    last_checked_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    company = relationship("Company", back_populates="office_locations")


class CompanyBrandAsset(Base):
    __tablename__ = "company_brand_assets"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    company_id: Mapped[str] = mapped_column(String(36), ForeignKey("companies.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    official_logo_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    cartoon_logo_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    primary_brand_color: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    illustration_status: Mapped[str] = mapped_column(String(40), default="verified", nullable=False)
    approval_status: Mapped[str] = mapped_column(String(40), default="approved", nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    company = relationship("Company")


class JobLocation(Base):
    __tablename__ = "job_locations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    job_id: Mapped[str] = mapped_column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)

    city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    district: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    state: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    workplace_type: Mapped[str] = mapped_column(String(40), default="not_specified", nullable=False, index=True)

    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    original_source_location: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    job = relationship("Job")
