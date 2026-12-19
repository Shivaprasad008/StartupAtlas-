from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from app.schemas.job import JobListItem
from app.schemas.resume import CandidateProfileResponse, JobPreferences, ResumeResponse


class OnboardingQuestion(BaseModel):
    id: str
    question: str
    options: List[str] = Field(default_factory=list)
    allow_custom: bool = True
    multi_select: bool = False
    prefilled_value: Optional[Any] = None


class OnboardingStateResponse(BaseModel):
    onboarding_completed: bool
    profile_confirmed: bool
    missing_questions: List[OnboardingQuestion] = Field(default_factory=list)
    current_preferences: JobPreferences


class OnboardingAnswerRequest(BaseModel):
    target_roles: Optional[List[str]] = None
    preferred_cities: Optional[List[str]] = None
    preferred_states: Optional[List[str]] = None
    all_india: Optional[bool] = None
    experience_level: Optional[str] = None
    work_modes: Optional[List[str]] = None
    employment_types: Optional[List[str]] = None
    mark_completed: bool = True


class AISearchRequest(BaseModel):
    query: str
    only_resume_matches: bool = False
    limit: int = 12


class ParsedSearchFilters(BaseModel):
    keywords: List[str] = Field(default_factory=list)
    city: Optional[str] = None
    state: Optional[str] = None
    all_india: bool = False
    fresher_only: bool = False
    experience_max: Optional[int] = None
    work_mode: Optional[str] = None
    employment_type: Optional[str] = None
    use_resume_matching: bool = False


class AISearchResponse(BaseModel):
    assistant_message: str
    follow_up_question: Optional[str] = None
    parsed_filters: ParsedSearchFilters
    total_found: int
    jobs: List[JobListItem] = Field(default_factory=list)


class ScoreBreakdown(BaseModel):
    skills_score: float
    role_score: float
    experience_score: float
    education_score: float
    projects_score: float
    location_score: float


class SkillGapDetail(BaseModel):
    skills_matched: List[str] = Field(default_factory=list)
    skills_missing_required: List[str] = Field(default_factory=list)
    skills_missing_preferred: List[str] = Field(default_factory=list)
    experience_compatibility: str
    education_compatibility: str
    location_compatibility: str
    learning_suggestions: List[str] = Field(default_factory=list)


class JobRecommendationItem(BaseModel):
    id: str
    job_id: str
    match_score: float
    match_category: str  # excellent, good, potential
    mandatory_eligible: bool
    mandatory_gaps: List[str] = Field(default_factory=list)
    score_breakdown: ScoreBreakdown
    skill_gap: SkillGapDetail
    reasons: List[str] = Field(default_factory=list)
    alternative_role_reason: Optional[str] = None
    recommended_at: datetime
    job: JobListItem


class RecommendationsResponse(BaseModel):
    last_updated_at: Optional[datetime] = None
    total: int
    excellent_count: int
    good_count: int
    potential_count: int
    items: List[JobRecommendationItem] = Field(default_factory=list)


class ResumeDiscoveryResponse(BaseModel):
    resume: ResumeResponse
    profile: CandidateProfileResponse
    recommendations: RecommendationsResponse
    jobs_analyzed: int = 0
    provisional: bool = True


class GuestResumeDiscoveryResponse(BaseModel):
    filename: str
    file_size_bytes: int
    is_guest: bool = True
    provisional: bool = True
    profile: CandidateProfileResponse
    recommendations: RecommendationsResponse
    jobs_analyzed: int = 0


class AIChatRequest(BaseModel):
    message: str
    conversation_id: Optional[str] = None
    category: Optional[str] = None
    guided_step_key: Optional[str] = None
    guided_answer: Optional[str] = None


class AIConversationCreateRequest(BaseModel):
    title: Optional[str] = "New Career Chat"
    category: Optional[str] = "all"


class AIConversationUpdateRequest(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    is_archived: Optional[bool] = None


class AIConversationAttachmentItem(BaseModel):
    id: str
    resume_id: Optional[str] = None
    file_name: str
    file_type: str
    file_size_bytes: int = 0
    created_at: datetime


class AIChatMessageItem(BaseModel):
    id: str
    role: str
    content: str
    message_type: str = "text"
    jobs: List[JobListItem] = Field(default_factory=list)
    skill_gaps: List[str] = Field(default_factory=list)
    suggested_actions: List[str] = Field(default_factory=list)
    resume_analysis: Optional[Dict[str, Any]] = None
    applications: Optional[List[Dict[str, Any]]] = None
    guided_question: Optional[Dict[str, Any]] = None
    interview_prep: Optional[Dict[str, Any]] = None
    attachment: Optional[Dict[str, Any]] = None
    created_at: datetime


class AIConversationSummary(BaseModel):
    id: str
    title: str
    category: str = "all"
    is_archived: bool = False
    resume_id: Optional[str] = None
    last_message_preview: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class AIConversationDetail(BaseModel):
    id: str
    title: str
    category: str = "all"
    is_archived: bool = False
    resume_id: Optional[str] = None
    attachments: List[AIConversationAttachmentItem] = Field(default_factory=list)
    messages: List[AIChatMessageItem] = Field(default_factory=list)


class AIChatResponse(BaseModel):
    conversation_id: str
    title: Optional[str] = None
    category: str = "all"
    assistant_message: str
    message_type: str = "text"
    jobs: List[JobListItem] = Field(default_factory=list)
    skill_gaps: List[str] = Field(default_factory=list)
    suggested_actions: List[str] = Field(default_factory=list)
    resume_analysis: Optional[Dict[str, Any]] = None
    applications: Optional[List[Dict[str, Any]]] = None
    guided_question: Optional[Dict[str, Any]] = None
    interview_prep: Optional[Dict[str, Any]] = None
    attachment: Optional[Dict[str, Any]] = None

