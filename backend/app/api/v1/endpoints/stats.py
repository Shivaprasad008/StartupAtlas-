from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from app.db.session import get_db
from app.models.company import Company, CompanyIndustry, Industry
from app.models.job import Job
from app.schemas.common import StatisticsResponse

router = APIRouter()

VERIFIED_COMPANY_STATUSES = [
    "verified",
    "dpiit_recognized",
    "state_gov_recognized",
    "incubator_backed",
    "verified_official_startup",
]


def _live_jobs_filter(query):
    return query.filter(
        Job.deleted_at.is_(None),
        Job.status == "open",
        or_(
            Job.lifecycle_status.is_(None),
            ~Job.lifecycle_status.in_(["expired", "stale", "source_unavailable"]),
        ),
        ~Job.verification_status.in_(["Closed", "Expired", "Link Error"]),
    )


@router.get("", response_model=StatisticsResponse)
def get_stats(db: Session = Depends(get_db)):
    total_companies = db.query(Company).filter(Company.deleted_at.is_(None)).count()
    verified_companies = (
        db.query(Company)
        .filter(
            Company.deleted_at.is_(None),
            func.lower(Company.verification_status).in_(VERIFIED_COMPANY_STATUSES),
        )
        .count()
    )
    companies_hiring = (
        _live_jobs_filter(
            db.query(func.count(func.distinct(Job.company_id)))
            .join(Company, Company.id == Job.company_id)
            .filter(Company.deleted_at.is_(None))
        )
        .scalar()
        or 0
    )

    total_jobs = _live_jobs_filter(db.query(Job)).count()
    live_verified_jobs = (
        _live_jobs_filter(db.query(Job))
        .filter(Job.verification_status == "Verified Open")
        .count()
    )
    fresher_jobs = (
        _live_jobs_filter(db.query(Job))
        .filter(or_(Job.fresher_eligible.is_(True), Job.experience_min == 0))
        .count()
    )
    internship_jobs = (
        _live_jobs_filter(db.query(Job))
        .filter(
            or_(
                Job.internship_eligible.is_(True),
                func.lower(Job.employment_type) == "internship",
            )
        )
        .count()
    )

    total_cities = (
        db.query(func.count(func.distinct(func.lower(Company.city))))
        .filter(Company.deleted_at.is_(None), Company.city.isnot(None), Company.city != "")
        .scalar()
        or 0
    )
    states_covered = (
        db.query(func.count(func.distinct(func.lower(Company.state))))
        .filter(
            Company.deleted_at.is_(None),
            Company.state.isnot(None),
            Company.state != "",
            func.lower(Company.state) != "all india",
        )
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
    companies_with_careers_page = (
        db.query(Company)
        .filter(
            Company.deleted_at.is_(None),
            Company.careers_url.isnot(None),
            Company.careers_url != "",
        )
        .count()
    )

    latest_job_verif = db.query(func.max(Job.last_verified_at)).scalar()
    latest_comp_upd = db.query(func.max(Company.updated_at)).scalar()
    latest_dt = max(
        [dt for dt in (latest_job_verif, latest_comp_upd) if dt is not None],
        default=datetime.now(timezone.utc).replace(tzinfo=None),
    )

    return StatisticsResponse(
        total_companies=total_companies,
        verified_companies=verified_companies,
        companies_hiring=companies_hiring,
        total_jobs=total_jobs,
        verified_jobs=live_verified_jobs,
        live_verified_jobs=live_verified_jobs,
        fresher_jobs=fresher_jobs,
        internship_jobs=internship_jobs,
        total_cities=total_cities,
        states_covered=states_covered,
        total_industries=total_industries,
        companies_with_careers_page=companies_with_careers_page,
        dpiit_national_benchmark=262000,
        dpiit_benchmark_label="2.62 lakh+ DPIIT-recognised startups",
        dpiit_benchmark_source="Press Information Bureau (PIB), Govt. of India",
        dpiit_benchmark_date="2026-11-09",
        metric_definitions={
            "dpiit_national_benchmark": "Official Government of India DPIIT-recognised startup total (PIB, 9 Nov 2026). National ecosystem benchmark, not StartupAtlas DB count.",
            "total_companies": "Distinct Indian startup profiles currently stored in the StartupAtlas directory.",
            "verified_companies": "Startups verified via DPIIT, state startup portals, official websites, or government-backed incubators.",
            "companies_hiring": "Distinct startups with at least one open, non-expired vacancy.",
            "live_verified_jobs": "Open, non-expired vacancies with Verified Open link status.",
            "fresher_jobs": "Open, non-expired vacancies explicitly marked fresher-eligible (0-1 yrs).",
            "internship_jobs": "Open, non-expired internship opportunities across startups.",
            "total_cities": "Distinct Indian cities with startup profiles in the directory.",
            "states_covered": "Distinct Indian States and Union Territories with imported startup records.",
            "companies_with_careers_page": "Startups with a verified official careers portal URL.",
        },
        last_updated=latest_dt.strftime("%Y-%m-%d %H:%M UTC"),
    )
