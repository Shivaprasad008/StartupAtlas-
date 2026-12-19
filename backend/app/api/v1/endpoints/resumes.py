from typing import List
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.job import Job
from app.models.resume import Resume
from app.models.user import User
from app.schemas.ai import ResumeDiscoveryResponse
from app.schemas.resume import (
    CandidateProfileResponse,
    CandidateProfileUpdate,
    ResumeResponse,
)
from app.services.matching_service import RecommendationEngine
from app.services.resume_service import CandidateProfileService, ResumeUploadService

router = APIRouter()


@router.post("/resumes/upload", response_model=ResumeResponse)
async def upload_resume(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a PDF or DOCX resume, extract candidate info, and save as pending review."""
    resume = await ResumeUploadService.upload_and_parse(db, current_user, file)
    return ResumeUploadService.to_response(resume)


@router.get("/resumes", response_model=List[ResumeResponse])
def list_resumes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List all uploaded resume versions for the authenticated candidate."""
    resumes = (
        db.query(Resume)
        .filter(Resume.user_id == current_user.id)
        .order_by(Resume.version.desc())
        .all()
    )
    return [ResumeUploadService.to_response(r) for r in resumes]


@router.post("/resumes/discover", response_model=ResumeDiscoveryResponse)
async def upload_and_discover_jobs(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload resume, extract full candidate profile, analyze live jobs, and return ranked matches."""
    resume = await ResumeUploadService.upload_and_parse(db, current_user, file)
    profile = CandidateProfileService.get_or_create_profile(db, current_user)
    recommendations = RecommendationEngine.refresh_recommendations(db, current_user)
    jobs_analyzed = (
        db.query(Job)
        .filter(
            Job.deleted_at.is_(None),
            Job.status == "open",
            Job.lifecycle_status.notin_(["expired", "source_unavailable"]),
        )
        .count()
    )
    return ResumeDiscoveryResponse(
        resume=ResumeUploadService.to_response(resume),
        profile=CandidateProfileService.to_response(profile),
        recommendations=recommendations,
        jobs_analyzed=jobs_analyzed,
        provisional=not bool(profile.is_confirmed),
    )


@router.post("/resumes/{resume_id}/discover", response_model=ResumeDiscoveryResponse)
def discover_jobs_for_resume(
    resume_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Activate an existing resume version and immediately run job discovery & matching."""
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == current_user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found.")
    db.query(Resume).filter(Resume.user_id == current_user.id).update({"is_active": False})
    resume.is_active = True
    profile = CandidateProfileService.apply_resume_to_profile(db, current_user, resume, commit=False)
    db.commit()
    db.refresh(resume)
    db.refresh(profile)
    recommendations = RecommendationEngine.refresh_recommendations(db, current_user)
    jobs_analyzed = (
        db.query(Job)
        .filter(
            Job.deleted_at.is_(None),
            Job.status == "open",
            Job.lifecycle_status.notin_(["expired", "source_unavailable"]),
        )
        .count()
    )
    return ResumeDiscoveryResponse(
        resume=ResumeUploadService.to_response(resume),
        profile=CandidateProfileService.to_response(profile),
        recommendations=recommendations,
        jobs_analyzed=jobs_analyzed,
        provisional=not bool(profile.is_confirmed),
    )


@router.post("/resumes/{resume_id}/activate", response_model=ResumeResponse)
def activate_resume(
    resume_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Switch active resume version for the authenticated candidate."""
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == current_user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found.")
    db.query(Resume).filter(Resume.user_id == current_user.id).update({"is_active": False})
    resume.is_active = True
    CandidateProfileService.apply_resume_to_profile(db, current_user, resume, commit=False)
    db.commit()
    db.refresh(resume)
    return ResumeUploadService.to_response(resume)


@router.delete("/resumes/{resume_id}")
def delete_resume(
    resume_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a specific resume file and its database record."""
    ResumeUploadService.delete_resume(db, current_user, resume_id)
    return {"success": True, "message": "Resume deleted."}


@router.get("/profile", response_model=CandidateProfileResponse)
def get_candidate_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve the authenticated candidate's structured profile for review or matching."""
    profile = CandidateProfileService.get_or_create_profile(db, current_user)
    return CandidateProfileService.to_response(profile)


@router.put("/profile", response_model=CandidateProfileResponse)
def update_candidate_profile(
    payload: CandidateProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Review, edit, and confirm candidate profile details."""
    profile = CandidateProfileService.update_and_confirm(db, current_user, payload)
    return CandidateProfileService.to_response(profile)


@router.delete("/profile")
def delete_candidate_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete all candidate resumes and extracted profile data."""
    CandidateProfileService.delete_profile_and_resumes(db, current_user)
    return {"success": True, "message": "All resumes and extracted profile data deleted."}
