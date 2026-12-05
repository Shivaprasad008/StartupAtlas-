from typing import List, Optional
from fastapi import APIRouter, Depends, File, Query, UploadFile
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import get_current_user, get_optional_current_user
from app.db.session import get_db
from app.models.job import Job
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
    OnboardingAnswerRequest,
    OnboardingStateResponse,
)
from app.services.ai_search_service import AIChatService, AIConversationService, JobSearchAgent

router = APIRouter()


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
