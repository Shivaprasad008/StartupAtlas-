from datetime import datetime
import uuid
from typing import Optional
from sqlalchemy import String, Integer, Float, DateTime, Boolean, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base, utcnow


def generate_uuid() -> str:
    return str(uuid.uuid4())


class Company(Base):
    __tablename__ = "companies"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    alt_names: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    website_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    logo_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    short_description: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    product_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    product_description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    business_model: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    company_stage: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    employee_range: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    founded_year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    state: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    country: Mapped[str] = mapped_column(String(100), default="India")
    office_address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    map_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    careers_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    ats_provider: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    ats_board_token: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    last_synced_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    sync_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    source_health: Mapped[str] = mapped_column(String(50), default="healthy", index=True)

    contact_page_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    linkedin_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    twitter_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    legal_name: Mapped[Optional[str]] = mapped_column(String(250), nullable=True)
    cin: Mapped[Optional[str]] = mapped_column(String(30), nullable=True, index=True)
    dpiit_number: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    operating_status: Mapped[str] = mapped_column(String(40), default="active", nullable=False, index=True)
    stage_classification: Mapped[Optional[str]] = mapped_column(String(60), nullable=True, index=True)
    verification_status: Mapped[str] = mapped_column(String(50), default="unverified", index=True)
    dpiit_recognition_status: Mapped[str] = mapped_column(String(50), default="NOT_VERIFIED", nullable=False)
    job_availability: Mapped[str] = mapped_column(String(50), default="VERIFICATION REQUIRED", nullable=False, index=True)
    hiring_source: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    last_job_check: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    founders: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    source_workbooks_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    source_evidence: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    last_verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    source_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    source_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    headquarters_location_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    company_logo_source: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    company_illustration_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    company_illustration_source: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    illustration_style: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    brand_primary_color: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    brand_color_source: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    image_verification_status: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    image_updated_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    industries = relationship("CompanyIndustry", back_populates="company", cascade="all, delete-orphan")
    jobs = relationship("Job", back_populates="company", cascade="all, delete-orphan")
    contacts = relationship("RecruitmentContact", back_populates="company", cascade="all, delete-orphan")
    source_records = relationship("SourceRecord", back_populates="company", cascade="all, delete-orphan")
    office_locations = relationship("CompanyOfficeLocation", back_populates="company", cascade="all, delete-orphan")


class Industry(Base):
    __tablename__ = "industries"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    description: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    parent_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("industries.id"), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    companies = relationship("CompanyIndustry", back_populates="industry")
    jobs = relationship("Job", back_populates="industry")


class CompanyIndustry(Base):
    __tablename__ = "company_industries"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    company_id: Mapped[str] = mapped_column(String(36), ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    industry_id: Mapped[str] = mapped_column(String(36), ForeignKey("industries.id", ondelete="CASCADE"), nullable=False)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False)

    company = relationship("Company", back_populates="industries")
    industry = relationship("Industry", back_populates="companies")
