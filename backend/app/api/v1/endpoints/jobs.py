from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.services.job_service import JobService
from app.services.verification_service import VerificationService
from app.schemas.job import JobListItem, JobDetail, ApplyCheckResponse
from app.schemas.common import PaginatedResponse, PaginationMeta

router = APIRouter()

@router.get("", response_model=PaginatedResponse[JobListItem])
def list_jobs(
    q: Optional[str] = Query(None, description="Search term for title, company, skills, or department"),
    role_category: Optional[str] = Query(None, description="Category: Software & Backend, Frontend Development, AI & Machine Learning, etc."),
    experience_level: Optional[str] = Query(None, description="fresher, 0-1, 1-3, 3-5, 5+"),
    fresher_only: Optional[bool] = Query(None, description="Filter explicitly for fresher friendly roles"),
    verified_only: Optional[bool] = Query(None, description="Only show verified live vacancies"),
    employment_type: Optional[str] = Query(None, description="full-time, internship, part-time, contract"),
    work_mode: Optional[str] = Query(None, description="remote, hybrid, onsite"),
    city: Optional[str] = Query(None, description="Filter by city"),
    state: Optional[str] = Query(None, description="Filter by state"),
    skill: Optional[str] = Query(None, description="Filter by required skill"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db)
):
    service = JobService(db)
    items, total = service.list_jobs(
        q=q,
        role_category=role_category,
        experience_level=experience_level,
        fresher_only=fresher_only,
        verified_only=verified_only,
        employment_type=employment_type,
        work_mode=work_mode,
        city=city,
        state=state,
        skill=skill,
        page=page,
        limit=limit
    )
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    return PaginatedResponse(
        items=items,
        pagination=PaginationMeta(page=page, limit=limit, total=total, totalPages=total_pages)
    )


@router.get("/featured")
def get_featured_jobs(
    limit: int = Query(12, ge=1, le=24),
    max_per_company: int = Query(2, ge=1, le=3),
    q: Optional[str] = Query(None),
    role_category: Optional[str] = Query(None),
    fresher_only: Optional[bool] = Query(None),
    employment_type: Optional[str] = Query(None),
    work_mode: Optional[str] = Query(None),
    city: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Return a company-diverse set of open jobs (max 2 per company, no adjacent duplicates)."""
    service = JobService(db)
    return service.get_diverse_featured_jobs(
        limit=limit,
        max_per_company=max_per_company,
        q=q,
        role_category=role_category,
        fresher_only=fresher_only,
        employment_type=employment_type,
        work_mode=work_mode,
        city=city,
        state=state,
    )

@router.get("/{job_id}/apply", response_model=ApplyCheckResponse)
def check_apply_gate(job_id: str, db: Session = Depends(get_db)):
    """
    Authoritative Application Flow Gate:
    1. Retrieves the current job record.
    2. Validates that the application URL exists and is well-formed.
    3. Confirms that it has an approved verification status (Verified Open or Pending Verification with valid URL).
    4. If the link is broken / unverified: disables Apply and provides fallback to the company's official careers portal.
    """
    from app.utils.url_validator import validate_application_url

    service = JobService(db)
    job = service.get_job_by_id(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    company = job.company
    company_home_urls = {
        u.strip().rstrip("/").lower()
        for u in [company.careers_url if company else None, company.website_url if company else None]
        if u
    }

    # Validate the stored application URL and ensure it is NOT a generic company homepage/careers page
    url_valid, normalized_url, url_error = validate_application_url(job.application_url)
    if url_valid and normalized_url and normalized_url.strip().rstrip("/").lower() in company_home_urls:
        url_valid = False
        normalized_url = None
        url_error = "Stored URL points to generic company careers/website homepage instead of an individual vacancy."

    is_verified_open = (job.verification_status == "Verified Open") and (job.status == "open")
    is_pending_with_url = (job.verification_status == "Pending Verification") and (job.status == "open") and url_valid

    if (is_verified_open or is_pending_with_url) and url_valid and normalized_url:
        return ApplyCheckResponse(
            can_apply=True,
            job_id=job.id,
            title=job.title,
            company_name=company.name if company else "",
            verification_status=job.verification_status or "Verified Open",
            application_url=normalized_url,
            fallback_careers_url=None,
            last_verified_at=job.last_verified_at
        )
    elif job.verification_status in ("Link Error", "Closed", "Expired"):
        return ApplyCheckResponse(
            can_apply=False,
            job_id=job.id,
            title=job.title,
            company_name=company.name if company else "",
            verification_status=job.verification_status or "Link Error",
            application_url=None,
            fallback_careers_url=None,
            reason="This individual job application destination failed link verification or is currently closed.",
            last_verified_at=job.last_verified_at
        )
    elif not url_valid:
        return ApplyCheckResponse(
            can_apply=False,
            job_id=job.id,
            title=job.title,
            company_name=company.name if company else "",
            verification_status="Link Error",
            application_url=None,
            fallback_careers_url=None,
            reason=f"Individual job application destination unavailable: {url_error or 'Invalid format'}",
            last_verified_at=job.last_verified_at
        )
    else:
        return ApplyCheckResponse(
            can_apply=False,
            job_id=job.id,
            title=job.title,
            company_name=company.name if company else "",
            verification_status=job.verification_status or "Needs Reverification",
            application_url=None,
            fallback_careers_url=None,
            reason="Individual application link is pending verification.",
            last_verified_at=job.last_verified_at
        )

@router.post("/{job_id}/report-broken")
def report_broken_link(job_id: str, note: Optional[str] = None, db: Session = Depends(get_db)):
    """Allows candidates or admins to flag a broken vacancy URL."""
    v_service = VerificationService(db)
    res = v_service.report_broken_link(job_id, reported_by="candidate", user_note=note)
    if not res.get("success"):
        raise HTTPException(status_code=404, detail=res.get("error"))
    return res

@router.post("/{job_id}/verify")
async def verify_single_job(job_id: str, db: Session = Depends(get_db)):
    """Triggers live URL verification for a specific job."""
    v_service = VerificationService(db)
    res = await v_service.verify_job_url(job_id, admin_user="admin_trigger")
    if not res.get("success"):
        raise HTTPException(status_code=404, detail=res.get("error"))
    return res

@router.get("/{job_id}", response_model=JobDetail)
def get_job(job_id: str, db: Session = Depends(get_db)):
    service = JobService(db)
    job = service.get_job_by_id(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job
