from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, HttpUrl

class CompanyOfficeLocationItem(BaseModel):
    id: str
    company_id: str
    office_name: Optional[str] = None
    office_type: str
    address: Optional[str] = None
    complete_address: Optional[str] = None
    building_name: Optional[str] = None
    street: Optional[str] = None
    locality: Optional[str] = None
    city: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    postal_code: Optional[str] = None
    country: str = "India"
    google_place_id: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location_accuracy: str = "city_only"
    source_url: Optional[str] = None
    source_type: Optional[str] = None
    verification_status: str
    verified_at: Optional[datetime] = None
    last_checked_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class IndustryBrief(BaseModel):
    id: str
    name: str
    slug: str
    is_primary: bool = False

    class Config:
        from_attributes = True

class CompanyBase(BaseModel):
    name: str
    website_url: Optional[str] = None
    logo_url: Optional[str] = None
    short_description: Optional[str] = None
    description: Optional[str] = None
    product_name: Optional[str] = None
    product_description: Optional[str] = None
    business_model: Optional[str] = None
    company_stage: Optional[str] = None
    employee_range: Optional[str] = None
    founded_year: Optional[int] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = "India"
    office_address: Optional[str] = None
    careers_url: Optional[str] = None
    contact_page_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    twitter_url: Optional[str] = None
    verification_status: Optional[str] = "unverified"

class CompanyCreate(CompanyBase):
    slug: Optional[str] = None
    industry_ids: Optional[List[str]] = []

class CompanyUpdate(BaseModel):
    name: Optional[str] = None
    website_url: Optional[str] = None
    short_description: Optional[str] = None
    description: Optional[str] = None
    product_name: Optional[str] = None
    product_description: Optional[str] = None
    company_stage: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    office_address: Optional[str] = None
    careers_url: Optional[str] = None
    verification_status: Optional[str] = None

class CompanyListItem(BaseModel):
    id: str
    slug: str
    name: str
    logo_url: Optional[str] = None
    website_url: Optional[str] = None
    short_description: Optional[str] = None
    product_name: Optional[str] = None
    company_stage: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    careers_url: Optional[str] = None
    verification_status: str
    legal_name: Optional[str] = None
    cin: Optional[str] = None
    dpiit_number: Optional[str] = None
    operating_status: str = "active"
    stage_classification: Optional[str] = None
    dpiit_recognition_status: str = "NOT_VERIFIED"
    job_availability: str = "VERIFICATION REQUIRED"
    hiring_source: Optional[str] = None
    last_job_check: Optional[datetime] = None
    founders: Optional[str] = None
    source_evidence: Optional[str] = None
    last_verified_at: Optional[datetime] = None
    active_jobs_count: int = 0
    industries: List[IndustryBrief] = []
    headquarters_location_id: Optional[str] = None
    company_logo_source: Optional[str] = None
    company_illustration_url: Optional[str] = None
    company_illustration_source: Optional[str] = None
    illustration_style: Optional[str] = None
    brand_primary_color: Optional[str] = None
    brand_color_source: Optional[str] = None
    image_verification_status: Optional[str] = None
    office_locations: List[CompanyOfficeLocationItem] = []

    class Config:
        from_attributes = True

class CompanyDetail(CompanyListItem):
    description: Optional[str] = None
    product_description: Optional[str] = None
    business_model: Optional[str] = None
    employee_range: Optional[str] = None
    founded_year: Optional[int] = None
    office_address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    map_url: Optional[str] = None
    contact_page_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    twitter_url: Optional[str] = None
    source_url: Optional[str] = None
    created_at: datetime
    updated_at: datetime
