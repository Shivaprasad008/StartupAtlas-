import json
from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, field_validator

class CompanyBrief(BaseModel):
    id: str
    slug: str
    name: str
    logo_url: Optional[str] = None
    website_url: Optional[str] = None
    careers_url: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    verification_status: str

    class Config:
        from_attributes = True

class JobBase(BaseModel):
    title: str
    department: Optional[str] = None
    role_category: Optional[str] = None
    description: Optional[str] = None
    responsibilities: Optional[str] = None
    required_qualifications: Optional[str] = None
    preferred_qualifications: Optional[str] = None
    required_skills: Optional[List[str]] = []
    preferred_skills: Optional[List[str]] = []
    experience_min: Optional[int] = None
    experience_max: Optional[int] = None
    experience_label: Optional[str] = None
    fresher_eligible: Optional[bool] = None
    internship_eligible: Optional[bool] = None
    eligibility_label: Optional[str] = None
    employment_type: Optional[str] = "full-time"
    work_mode: Optional[str] = "onsite"
    city: Optional[str] = None
    state: Optional[str] = None
    location_text: Optional[str] = None
    salary_min: Optional[float] = None
    salary_max: Optional[float] = None
    salary_currency: Optional[str] = "INR"
    salary_period: Optional[str] = "annual"
    application_url: Optional[str] = None
    source_url: Optional[str] = None
    source_platform: Optional[str] = "manual"
    status: Optional[str] = "open"

class JobCreate(JobBase):
    company_id: str

class JobListItem(BaseModel):
    id: str
    title: str
    department: Optional[str] = None
    role_category: Optional[str] = None
    experience_min: Optional[int] = None
    experience_max: Optional[int] = None
    experience_label: Optional[str] = None
    fresher_eligible: Optional[bool] = None
    internship_eligible: Optional[bool] = None
    eligibility_label: Optional[str] = None
    employment_type: Optional[str] = None
    work_mode: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    location_text: Optional[str] = None
    salary_min: Optional[float] = None
    salary_max: Optional[float] = None
    salary_currency: Optional[str] = "INR"
    salary_period: Optional[str] = "annual"
    required_skills: List[str] = []
    company_website_url: Optional[str] = None
    company_careers_url: Optional[str] = None
    job_details_url: Optional[str] = None
    application_url: Optional[str] = None
    source_platform: Optional[str] = None
    status: str
    verification_status: Optional[str] = "Pending Manual Review"
    verification_error_details: Optional[str] = None
    data_confidence: Optional[str] = "medium"
    last_verified_at: Optional[datetime] = None
    last_successful_verification: Optional[datetime] = None
    first_seen_at: datetime
    company: CompanyBrief

    @field_validator("required_skills", mode="before")
    @classmethod
    def coerce_required_skills(cls, v):
        if v is None:
            return []
        if isinstance(v, str):
            try:
                parsed = json.loads(v)
                return parsed if isinstance(parsed, list) else []
            except Exception:
                return [s.strip() for s in v.split(",") if s.strip()]
        return v

    class Config:
        from_attributes = True

class JobDetail(JobListItem):
    description: Optional[str] = None
    responsibilities: Optional[str] = None
    required_qualifications: Optional[str] = None
    preferred_qualifications: Optional[str] = None
    preferred_skills: List[str] = []
    education_requirements: Optional[str] = None
    certifications: Optional[str] = None
    source_url: Optional[str] = None
    posted_at: Optional[datetime] = None
    application_deadline: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

class ApplyCheckResponse(BaseModel):
    can_apply: bool
    job_id: str
    title: str
    company_name: str
    verification_status: Optional[str] = "Pending Verification"
    application_url: Optional[str] = None
    fallback_careers_url: Optional[str] = None
    reason: Optional[str] = None
    last_verified_at: Optional[datetime] = None

