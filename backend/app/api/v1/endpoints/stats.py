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
            .filter(
                Company.deleted_at.is_(None),
                Job.verification_status == "Verified Open",
            )
        )
        .scalar()
        or 0
    )

    total_open_jobs = _live_jobs_filter(db.query(Job)).count()
    verified_open_jobs = (
        _live_jobs_filter(db.query(Job))
        .filter(Job.verification_status == "Verified Open")
        .count()
    )
    fresher_jobs = (
        _live_jobs_filter(db.query(Job))
        .filter(Job.fresher_eligible.is_(True))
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
        india_dpiit_recognized_startups=262000,
        dpiit_count_as_of="2026-11-09",
        dpiit_source_url="https://www.pib.gov.in/PressNoteDetails.aspx?ModuleId=3&NoteId=160746&lang=1&reg=48",
        total_companies=total_companies,
        verified_companies=verified_companies,
        companies_hiring=companies_hiring,
        total_open_jobs=total_open_jobs,
        verified_open_jobs=verified_open_jobs,
        total_jobs=total_open_jobs,
        verified_jobs=verified_open_jobs,
        live_verified_jobs=verified_open_jobs,
        fresher_jobs=fresher_jobs,
        internship_jobs=internship_jobs,
        total_cities=total_cities,
        states_covered=states_covered,
        total_industries=total_industries,
        companies_with_careers_pages=companies_with_careers_page,
        companies_with_careers_page=companies_with_careers_page,
        dpiit_national_benchmark=262000,
        dpiit_benchmark_label="2.62 lakh+ DPIIT-recognised startups",
        dpiit_benchmark_source="Press Information Bureau (PIB), Govt. of India",
        dpiit_benchmark_date="2026-11-09",
        metric_definitions={
            "india_dpiit_recognized_startups": "Official Government of India DPIIT-recognised startup total (PIB, 9 Nov 2026). National ecosystem benchmark, not StartupAtlas DB count.",
            "total_companies": "Unique non-deleted Indian startup profiles in the StartupAtlas directory.",
            "verified_companies": "Unique startups meeting StartupAtlas verification criteria (DPIIT, state portal, incubator, or official website).",
            "companies_hiring": "Distinct startups with at least one Verified Open, non-expired vacancy.",
            "total_open_jobs": "Non-deleted jobs with open status, excluding expired and stale records.",
            "verified_open_jobs": "Open, non-expired vacancies with Verified Open link status.",
            "fresher_jobs": "Open, non-expired vacancies explicitly marked fresher_eligible = true.",
            "internship_jobs": "Open, non-expired internship opportunities across startups.",
            "total_cities": "Unique cities represented by active startup or job records.",
            "states_covered": "Distinct Indian States and Union Territories with imported startup records.",
            "companies_with_careers_pages": "Unique startups with a usable official careers portal URL.",
        },
        last_updated=latest_dt.strftime("%Y-%m-%d %H:%M UTC"),
    )
