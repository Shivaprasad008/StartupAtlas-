from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from app.db.session import get_db
from app.models.company import Company, CompanyIndustry, Industry
from app.models.job import Job
from app.schemas.common import StatisticsResponse

router = APIRouter()

@router.get("", response_model=StatisticsResponse)
def get_stats(db: Session = Depends(get_db)):
    total_companies = db.query(Company).filter(Company.deleted_at.is_(None)).count()
    verified_companies = (
        db.query(Company)
        .filter(Company.deleted_at.is_(None), Company.verification_status == "verified")
        .count()
    )
    total_jobs = (
        db.query(Job)
        .filter(Job.deleted_at.is_(None), Job.status == "open")
        .count()
    )
    verified_jobs = (
        db.query(Job)
        .filter(
            Job.deleted_at.is_(None),
            Job.status == "open",
            Job.verification_status == "Verified Open",
        )
        .count()
    )
    fresher_jobs = (
        db.query(Job)
        .filter(
            Job.deleted_at.is_(None),
            Job.status == "open",
            or_(Job.fresher_eligible.is_(True), Job.experience_min == 0),
        )
        .count()
    )
    total_cities = (
        db.query(func.count(func.distinct(func.lower(Company.city))))
        .filter(Company.deleted_at.is_(None), Company.city.isnot(None), Company.city != "")
        .scalar()
        or 0
    )
    total_industries = (
        db.query(func.count(func.distinct(func.lower(Industry.name))))
        .join(CompanyIndustry, CompanyIndustry.industry_id == Industry.id)
        .join(Company, Company.id == CompanyIndustry.company_id)
        .filter(Company.deleted_at.is_(None))
        .scalar()
        or 0
    )

    return StatisticsResponse(
        total_companies=total_companies,
        verified_companies=verified_companies,
        total_jobs=total_jobs,
        verified_jobs=verified_jobs,
        fresher_jobs=fresher_jobs,
        total_cities=total_cities,
        total_industries=total_industries,
        last_updated="Just now"
    )
