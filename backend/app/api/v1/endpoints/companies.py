from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.services.company_service import CompanyService
from app.services.job_service import JobService
from app.schemas.company import CompanyListItem, CompanyDetail
from app.schemas.job import JobListItem
from app.schemas.common import PaginatedResponse, PaginationMeta

router = APIRouter()

@router.get("", response_model=PaginatedResponse[CompanyListItem])
def list_companies(
    q: Optional[str] = Query(None, description="Search term for company name, product, or description"),
    industry: Optional[str] = Query(None, description="Filter by industry slug or name"),
    city: Optional[str] = Query(None, description="Filter by city"),
    state: Optional[str] = Query(None, description="Filter by state"),
    stage: Optional[str] = Query(None, description="Filter by stage: Idea, Seed, Early, Growth, Mature"),
    verification_status: Optional[str] = Query(None, description="Filter by verification status"),
    job_availability: Optional[str] = Query(None, description="Filter by AVAILABLE, NOT AVAILABLE, VERIFICATION REQUIRED"),
    has_active_jobs: Optional[bool] = Query(None, description="Only companies with open jobs"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db)
):
    service = CompanyService(db)
    items, total = service.list_companies(
        q=q,
        industry=industry,
        city=city,
        state=state,
        company_stage=stage,
        verification_status=verification_status,
        job_availability=job_availability,
        has_active_jobs=has_active_jobs,
        page=page,
        limit=limit
    )
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    return PaginatedResponse(
        items=items,
        pagination=PaginationMeta(page=page, limit=limit, total=total, totalPages=total_pages)
    )

@router.get("/{slug}", response_model=CompanyDetail)
def get_company(slug: str, db: Session = Depends(get_db)):
    service = CompanyService(db)
    company = service.get_company_by_slug(slug)
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    return company

@router.get("/{slug}/jobs", response_model=List[JobListItem])
def get_company_jobs(slug: str, db: Session = Depends(get_db)):
    job_service = JobService(db)
    items, _ = job_service.list_jobs(company_slug=slug, limit=100)
    return items
