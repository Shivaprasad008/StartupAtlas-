import json
import time
from collections import defaultdict
from datetime import datetime
from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.core.security import get_current_user, get_optional_current_user
from app.db.session import get_db
from app.models.job import Job
from app.models.resume import CandidateProfile
from app.models.user import User
from app.schemas.ai import (
    AIChatRequest,
    AIChatResponse,
    AIConversationCreateRequest,
    AIConversationDetail,
    AIConversationSummary,
    AIConversationUpdateRequest,
    AISearchRequest,
    AISearchResponse,
    GuestResumeDiscoveryResponse,
    JobRecommendationItem,
    OnboardingAnswerRequest,
    OnboardingStateResponse,
    RecommendationsResponse,
    ScoreBreakdown,
    SkillGapDetail,
)
from app.schemas.resume import CandidateProfileResponse, JobPreferences
from app.services.ai_search_service import AIChatService, AIConversationService, JobSearchAgent
from app.services.job_service import JobService
from app.services.matching_service import JobMatchingEngine
from app.services.resume_service import ResumeParsingService, ResumeUploadService

router = APIRouter()

_GUEST_UPLOAD_WINDOW_SECONDS = 600
_GUEST_UPLOAD_MAX_REQUESTS = 15
_guest_upload_timestamps: Dict[str, List[float]] = defaultdict(list)


def _enforce_guest_rate_limit(client_ip: str) -> None:
    now = time.time()
    recent = [ts for ts in _guest_upload_timestamps[client_ip] if now - ts < _GUEST_UPLOAD_WINDOW_SECONDS]
    if len(recent) >= _GUEST_UPLOAD_MAX_REQUESTS:
        raise HTTPException(
            status_code=429,
            detail="Too many resume uploads from this IP. Please wait a few minutes and try again.",
        )
    recent.append(now)
    _guest_upload_timestamps[client_ip] = recent


@router.get("/health")
def ai_health_check(db: Session = Depends(get_db)):
    """Verify real AI provider connectivity, model configuration, and live database access."""
    from app.services.llm_provider import check_llm_health

    live_jobs_count = db.query(Job).filter(Job.status == "open", Job.deleted_at.is_(None)).count()
    llm = check_llm_health()
    return {
        "status": "connected" if llm["available"] else "disconnected",
        "ai_available": llm["available"],
        "provider": llm["provider"],
        "model": llm["model"],
        "gemini_configured": bool(settings.GEMINI_API_KEY),
        "live_jobs_count": live_jobs_count,
    }


@router.get("/onboarding", response_model=OnboardingStateResponse)
def get_onboarding_questions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return only missing/unconfirmed conversational preference questions for the candidate."""
    return AIConversationService.get_onboarding_state(db, current_user)


@router.post("/onboarding", response_model=OnboardingStateResponse)
def submit_onboarding_answers(
    payload: OnboardingAnswerRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Save candidate's conversational job preferences."""
    return AIConversationService.save_onboarding_answers(db, current_user, payload)


@router.post("/preferences/reset", response_model=OnboardingStateResponse)
def reset_onboarding_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Reset candidate's saved job preferences."""
    return AIChatService.reset_preferences(db, current_user)


@router.post("/search", response_model=AISearchResponse)
def ai_job_search(
    payload: AISearchRequest,
    current_user: User = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """Natural-language AI Job Search Agent backed by live verified database jobs."""
    return JobSearchAgent.search(
        db=db,
        user=current_user,
        query=payload.query,
        only_resume_matches=payload.only_resume_matches,
        limit=payload.limit,
    )


@router.post("/chat", response_model=AIChatResponse)
def ai_career_chat(
    payload: AIChatRequest,
    current_user: User = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """Unified conversational AI Career Agent supporting resume analysis, job search, applications, setup & interview prep."""
    return AIChatService.chat(
        db=db,
        user=current_user,
        message=payload.message,
        conversation_id=payload.conversation_id,
        category=payload.category,
        guided_step_key=payload.guided_step_key,
        guided_answer=payload.guided_answer,
    )


@router.get("/conversations", response_model=List[AIConversationSummary])
def list_ai_conversations(
    category: Optional[str] = Query(None),
    include_archived: bool = Query(False),
    q: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List saved AI Career Agent conversations for the authenticated candidate."""
    return AIChatService.list_conversations(
        db,
        current_user,
        category=category,
        include_archived=include_archived,
        q=q,
    )


@router.post("/conversations", response_model=AIConversationSummary)
def create_ai_conversation(
    payload: AIConversationCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a new AI Career Agent conversation."""
    return AIChatService.create_conversation(db, current_user, payload.title, payload.category)


@router.get("/conversations/{conversation_id}", response_model=AIConversationDetail)
def get_ai_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve a specific AI conversation (enforces user ownership)."""
    return AIChatService.get_conversation(db, current_user, conversation_id)


@router.patch("/conversations/{conversation_id}", response_model=AIConversationSummary)
def update_ai_conversation(
    conversation_id: str,
    payload: AIConversationUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Rename, recategorize, or archive an AI conversation."""
    return AIChatService.update_conversation(
        db,
        current_user,
        conversation_id,
        title=payload.title,
        category=payload.category,
        is_archived=payload.is_archived,
    )


@router.post("/conversations/{conversation_id}/attachments", response_model=AIChatResponse)
async def upload_conversation_attachment(
    conversation_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a PDF/DOCX/TXT resume inside an AI conversation and run inline analysis."""
    return await AIChatService.attach_resume_to_conversation(db, current_user, conversation_id, file)


@router.delete("/conversations/{conversation_id}")
def delete_ai_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a specific AI conversation."""
    AIChatService.delete_conversation(db, current_user, conversation_id)
    return {"success": True, "message": "Conversation deleted."}


@router.post("/guest-resume-match", response_model=GuestResumeDiscoveryResponse)
async def guest_resume_match(
    request: Request,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """Analyze a guest candidate's resume in-memory and return ranked live job matches without requiring login."""
    client_ip = request.client.host if request.client else "unknown"
    _enforce_guest_rate_limit(client_ip)

    content = await file.read()
    ext, _ = ResumeUploadService.validate_and_read(file, content)
    raw_text = ResumeParsingService.extract_text_from_bytes(content, ext)
    if not raw_text or len(raw_text.strip()) < 20:
        if ext == ".pdf":
            raise HTTPException(
                status_code=400,
                detail="No selectable text could be extracted from this PDF (it may be scanned or image-only). Please upload a text-based PDF, DOCX, or TXT resume.",
            )
        raise HTTPException(
            status_code=400,
            detail="The uploaded resume appears to be empty. Please upload a valid resume with text content.",
        )

    extracted = ResumeParsingService.parse_resume_text(raw_text)
    now = datetime.utcnow()

    # Temporary in-memory CandidateProfile (not added to DB session)
    temp_profile = CandidateProfile(
        id="guest-temp",
        user_id="guest-temp",
        full_name=extracted.full_name,
        email=extracted.email,
        phone=extracted.phone,
        location_city=extracted.location_city,
        location_state=extracted.location_state,
        linkedin_url=extracted.linkedin_url,
        github_url=extracted.github_url,
        portfolio_url=extracted.portfolio_url,
        education_json=json.dumps([e.model_dump() for e in extracted.education]),
        skills_json=extracted.skills.model_dump_json(),
        experience_json=json.dumps([e.model_dump() for e in extracted.experience]),
        projects_json=json.dumps([p.model_dump() for p in extracted.projects]),
        certifications_json=json.dumps(extracted.certifications),
        achievements_json=json.dumps(extracted.achievements),
        experience_years=extracted.experience_years,
        experience_level=extracted.experience_level,
        preferences_json=JobPreferences().model_dump_json(),
        is_confirmed=False,
    )

    jobs = (
        db.query(Job)
        .options(joinedload(Job.company))
        .filter(
            Job.deleted_at.is_(None),
            Job.status == "open",
            Job.lifecycle_status.notin_(["expired", "source_unavailable"]),
        )
        .all()
    )

    evaluated: List[JobRecommendationItem] = []
    for job in jobs:
        ev = JobMatchingEngine.evaluate_job(temp_profile, job)
        evaluated.append(
            JobRecommendationItem(
                id=f"guest-{job.id}",
                job_id=job.id,
                match_score=ev["match_score"],
                match_category=ev["match_category"],
                mandatory_eligible=ev["mandatory_eligible"],
                mandatory_gaps=ev["mandatory_gaps"],
                score_breakdown=ScoreBreakdown(**ev["score_breakdown"]),
                skill_gap=SkillGapDetail(
                    skills_matched=ev["skills_matched"],
                    skills_missing_required=ev["skills_missing_required"],
                    skills_missing_preferred=ev["skills_missing_preferred"],
                    experience_compatibility=ev["experience_compatibility"],
                    education_compatibility=ev["education_compatibility"],
                    location_compatibility=ev["location_compatibility"],
                    learning_suggestions=ev["learning_suggestions"],
                ),
                reasons=ev["reasons"],
                alternative_role_reason=ev.get("alternative_role_reason"),
                recommended_at=now,
                job=JobService.serialize_list_item(job),
            )
        )

    evaluated.sort(key=lambda item: (item.mandatory_eligible, item.match_score), reverse=True)
    top_matches = evaluated[:20]

    exc_count = sum(1 for item in top_matches if item.match_category == "excellent")
    good_count = sum(1 for item in top_matches if item.match_category == "good")
    pot_count = sum(1 for item in top_matches if item.match_category == "potential")

    profile_response = CandidateProfileResponse(
        id="guest-temp",
        user_id="guest-temp",
        active_resume_id=None,
        full_name=extracted.full_name,
        email=extracted.email,
        phone=extracted.phone,
        location_city=extracted.location_city,
        location_state=extracted.location_state,
        linkedin_url=extracted.linkedin_url,
        github_url=extracted.github_url,
        portfolio_url=extracted.portfolio_url,
        education=extracted.education,
        skills=extracted.skills,
        experience=extracted.experience,
        projects=extracted.projects,
        certifications=extracted.certifications,
        achievements=extracted.achievements,
        experience_years=extracted.experience_years,
        experience_level=extracted.experience_level,
        preferences=JobPreferences(),
        is_confirmed=False,
        confirmed_at=None,
        updated_at=now,
    )

    safe_filename = (file.filename or f"resume{ext}").split("/")[-1].split("\\")[-1]
    return GuestResumeDiscoveryResponse(
        filename=safe_filename,
        file_size_bytes=len(content),
        is_guest=True,
        provisional=True,
        profile=profile_response,
        recommendations=RecommendationsResponse(
            last_updated_at=now,
            total=len(top_matches),
            excellent_count=exc_count,
            good_count=good_count,
            potential_count=pot_count,
            items=top_matches,
        ),
        jobs_analyzed=len(jobs),
    )
