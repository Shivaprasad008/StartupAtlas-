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

class UserLogin(BaseModel):
    email: str
    password: str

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
