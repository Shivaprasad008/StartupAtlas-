from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel
from app.schemas.job import JobListItem

class UserRegister(BaseModel):
    name: str
    email: str
    password: str
    role: Optional[str] = "candidate"  # candidate, recruiter, founder
    preferred_roles: Optional[str] = None
    preferred_cities: Optional[str] = None
    registration_source: Optional[str] = "website"
    campaign_attribution: Optional[str] = None

class UserLogin(BaseModel):
    email: str
    password: str
    remember_me: bool = True

class UserProfileUpdate(BaseModel):
    name: Optional[str] = None
    preferred_roles: Optional[str] = None
    preferred_cities: Optional[str] = None
    skills: Optional[str] = None

class ForgotPasswordRequest(BaseModel):
    email: str

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    signup_method: Optional[str] = "Unknown"
    registration_source: Optional[str] = "Unknown"
    email_verified: bool = False
    account_status: str = "active"
    last_login_at: Optional[datetime] = None
    preferred_roles: Optional[str] = None
    preferred_cities: Optional[str] = None
    skills: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class SavedJobItem(BaseModel):
    id: str
    job_id: str
    created_at: datetime
    job: JobListItem

    class Config:
        from_attributes = True


class JobAlertCreate(BaseModel):
    title: str
    query: Optional[str] = None
    city: Optional[str] = None
    work_mode: Optional[str] = None
    fresher_only: bool = False
    frequency: str = "daily"


class JobAlertUpdate(BaseModel):
    is_active: Optional[bool] = None
    frequency: Optional[str] = None


class JobAlertItem(BaseModel):
    id: str
    title: str
    query: Optional[str] = None
    city: Optional[str] = None
    work_mode: Optional[str] = None
    fresher_only: bool
    frequency: str
    is_active: bool
    matched_jobs_count: int = 0
    created_at: datetime

    class Config:
        from_attributes = True
