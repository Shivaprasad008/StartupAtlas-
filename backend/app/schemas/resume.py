from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class EducationEntry(BaseModel):
    degree: str = ""
    field_of_study: Optional[str] = None
    institution: str = ""
    graduation_year: Optional[str] = None


class SkillsData(BaseModel):
    languages: List[str] = Field(default_factory=list)
    frameworks: List[str] = Field(default_factory=list)
    tools: List[str] = Field(default_factory=list)
    technical_skills: List[str] = Field(default_factory=list)


class ExperienceEntry(BaseModel):
    title: str = ""
    company: str = ""
    duration: Optional[str] = None
    type: str = "work"  # work | internship
    description: Optional[str] = None


class ProjectEntry(BaseModel):
    name: str = ""
    description: Optional[str] = None
    tech_stack: List[str] = Field(default_factory=list)
    url: Optional[str] = None


class JobPreferences(BaseModel):
    career_status: Optional[str] = None
    experience_level: Optional[str] = None
    target_roles: List[str] = Field(default_factory=list)
    preferred_cities: List[str] = Field(default_factory=list)
    preferred_states: List[str] = Field(default_factory=list)
    all_india: bool = False
    work_modes: List[str] = Field(default_factory=list)        # onsite, hybrid, remote, all
    employment_types: List[str] = Field(default_factory=list)  # full-time, internship, apprenticeship, contract, part-time, any


class ExtractedResumeData(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    location_city: Optional[str] = None
    location_state: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    education: List[EducationEntry] = Field(default_factory=list)
    skills: SkillsData = Field(default_factory=SkillsData)
    experience: List[ExperienceEntry] = Field(default_factory=list)
    projects: List[ProjectEntry] = Field(default_factory=list)
    certifications: List[str] = Field(default_factory=list)
    achievements: List[str] = Field(default_factory=list)
    experience_years: float = 0.0
    experience_level: str = "fresher"
    extraction_method: str = "deterministic"


class ResumeResponse(BaseModel):
    id: str
    user_id: str
    filename: str
    content_type: str
    file_size_bytes: int
    file_hash: str
    version: int
    review_status: str
    is_active: bool
    extracted_data: Optional[ExtractedResumeData] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class CandidateProfileUpdate(BaseModel):
    active_resume_id: Optional[str] = None
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    location_city: Optional[str] = None
    location_state: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    education: List[EducationEntry] = Field(default_factory=list)
    skills: SkillsData = Field(default_factory=SkillsData)
    experience: List[ExperienceEntry] = Field(default_factory=list)
    projects: List[ProjectEntry] = Field(default_factory=list)
    certifications: List[str] = Field(default_factory=list)
    achievements: List[str] = Field(default_factory=list)
    experience_years: float = 0.0
    experience_level: str = "fresher"
    preferences: Optional[JobPreferences] = None
    confirm_profile: bool = True


class CandidateProfileResponse(BaseModel):
    id: str
    user_id: str
    active_resume_id: Optional[str] = None
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    location_city: Optional[str] = None
    location_state: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    education: List[EducationEntry] = Field(default_factory=list)
    skills: SkillsData = Field(default_factory=SkillsData)
    experience: List[ExperienceEntry] = Field(default_factory=list)
    projects: List[ProjectEntry] = Field(default_factory=list)
    certifications: List[str] = Field(default_factory=list)
    achievements: List[str] = Field(default_factory=list)
    experience_years: float = 0.0
    experience_level: Optional[str] = "fresher"
    preferences: JobPreferences = Field(default_factory=JobPreferences)
    is_confirmed: bool = False
    onboarding_completed: bool = False
    confirmed_at: Optional[datetime] = None
    updated_at: datetime

    model_config = {"from_attributes": True}
