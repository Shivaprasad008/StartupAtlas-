import json
from typing import Optional, List
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_, func
from app.models.job import Job
from app.models.company import Company
from app.schemas.job import JobCreate, JobListItem, CompanyBrief

class JobRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, job_id: str) -> Optional[Job]:
        return (
            self.db.query(Job)
            .options(joinedload(Job.company))
            .filter(Job.id == job_id, Job.deleted_at == None)
            .first()
        )

    def list_jobs(
        self,
        q: Optional[str] = None,
        company_slug: Optional[str] = None,
        role_category: Optional[str] = None,
        experience_level: Optional[str] = None, # fresher, junior, mid, senior
        fresher_only: Optional[bool] = None,
        employment_type: Optional[str] = None,
        work_mode: Optional[str] = None,
        city: Optional[str] = None,
        state: Optional[str] = None,
        skill: Optional[str] = None,
        status: Optional[str] = "open",
        verified_only: Optional[bool] = True,
        has_apply_url: Optional[bool] = True,
        page: int = 1,
        limit: int = 20
    ):
        query = (
            self.db.query(Job)
            .join(Job.company)
            .options(joinedload(Job.company))
            .filter(
                Job.deleted_at == None,
                Company.deleted_at == None,
                ~func.lower(Company.verification_status).in_([
                    "not_eligible_general_employer",
                    "inactive_or_closed",
                ]),
            )
        )

        if status:
            query = query.filter(Job.status == status)

        # Exclude expired or stale jobs from live public results
        query = query.filter(
            or_(
                Job.lifecycle_status == None,
                ~Job.lifecycle_status.in_(["expired", "stale", "source_unavailable"])
            )
        )

        # Filter for valid application URLs
        if has_apply_url:
            query = query.filter(
                Job.application_url.isnot(None),
                Job.application_url != ""
            )

        if verified_only:
            query = query.filter(
                Job.verification_status.in_(["Verified Open", "Pending Verification"])
            )
        else:
            # Even when not filtering for verified only, exclude known broken/closed
            query = query.filter(
                ~Job.verification_status.in_(["Closed", "Expired", "Link Error"])
            )

        if company_slug:
            query = query.filter(Company.slug == company_slug)

        if q:
            tokens = [t.strip().lower() for t in q.split() if t.strip()]
            for tok in tokens:
                if tok in ("fresher", "freshers"):
                    query = query.filter(or_(Job.fresher_eligible == True, Job.experience_min == 0))
                    continue
                if tok in ("intern", "internship", "internships"):
                    query = query.filter(
                        or_(Job.internship_eligible == True, func.lower(Job.employment_type) == "internship")
                    )
                    continue
                if tok == "remote":
                    query = query.filter(func.lower(Job.work_mode) == "remote")
                    continue
                if tok == "hybrid":
                    query = query.filter(func.lower(Job.work_mode) == "hybrid")
                    continue
                search_term = f"%{tok}%"
                query = query.filter(
                    or_(
                        func.lower(Job.title).like(search_term),
                        func.lower(Company.name).like(search_term),
                        func.lower(Job.department).like(search_term),
                        func.lower(Job.role_category).like(search_term),
                        func.lower(Job.required_skills).like(search_term),
                        func.lower(Job.description).like(search_term),
                        func.lower(Job.city).like(search_term),
                        func.lower(Job.state).like(search_term),
                        func.lower(Job.location_text).like(search_term),
                    )
                )

        if role_category:
            query = query.filter(func.lower(Job.role_category) == role_category.lower())

        if fresher_only:
            query = query.filter(or_(Job.fresher_eligible == True, Job.experience_min == 0))

        if experience_level:
            exp = experience_level.lower()
            if exp == "fresher":
                query = query.filter(or_(Job.fresher_eligible == True, Job.experience_min == 0))
            elif exp in ("0-1", "0-2"):
                query = query.filter(Job.experience_min <= 1)
            elif exp in ("1-3", "junior"):
                query = query.filter(Job.experience_min >= 1, Job.experience_min <= 3)
            elif exp in ("3-5", "mid"):
                query = query.filter(Job.experience_min >= 3, Job.experience_min <= 5)
            elif exp in ("5+", "senior"):
                query = query.filter(Job.experience_min >= 5)

        if employment_type:
            query = query.filter(func.lower(Job.employment_type) == employment_type.lower())

        if work_mode:
            query = query.filter(func.lower(Job.work_mode) == work_mode.lower())

        if city:
            query = query.filter(or_(func.lower(Job.city) == city.lower(), func.lower(Company.city) == city.lower()))

        if state:
            query = query.filter(or_(func.lower(Job.state) == state.lower(), func.lower(Company.state) == state.lower()))

        if skill:
            skill_term = f"%{skill.lower()}%"
            query = query.filter(func.lower(Job.required_skills).like(skill_term))

        total = query.count()
        offset = (page - 1) * limit
        jobs = query.order_by(Job.last_successful_verification.desc(), Job.last_seen_at.desc()).offset(offset).limit(limit).all()

        items = []
        for j in jobs:
            skills = []
            if j.required_skills:
                try:
                    skills = json.loads(j.required_skills)
                except Exception:
                    skills = [s.strip() for s in j.required_skills.split(";") if s.strip()]

            items.append(
                JobListItem(
                    id=j.id,
                    title=j.title,
                    department=j.department,
                    role_category=j.role_category,
                    experience_min=j.experience_min,
                    experience_max=j.experience_max,
                    experience_label=j.experience_label,
                    fresher_eligible=j.fresher_eligible,
                    internship_eligible=j.internship_eligible,
                    eligibility_label=j.eligibility_label,
                    employment_type=j.employment_type,
                    work_mode=j.work_mode,
                    city=j.city or (j.company.city if j.company else None),
                    state=j.state or (j.company.state if j.company else None),
                    location_text=j.location_text,
                    salary_min=j.salary_min,
                    salary_max=j.salary_max,
                    salary_currency=j.salary_currency,
                    salary_period=j.salary_period,
                    required_skills=skills,
                    company_website_url=j.company.website_url if j.company else None,
                    company_careers_url=j.company.careers_url if j.company else None,
                    job_details_url=j.job_details_url or j.source_url,
                    application_url=j.application_url,
                    source_platform=j.source_platform,
                    status=j.status,
                    verification_status=j.verification_status or "Pending Manual Review",
                    verification_error_details=j.verification_error_details,
                    data_confidence=j.data_confidence or "medium",
                    last_verified_at=j.last_verified_at,
                    last_successful_verification=j.last_successful_verification,
                    first_seen_at=j.first_seen_at,
                    company=CompanyBrief(
                        id=j.company.id,
                        slug=j.company.slug,
                        name=j.company.name,
                        logo_url=j.company.logo_url,
                        website_url=j.company.website_url,
                        careers_url=j.company.careers_url,
                        city=j.company.city,
                        state=j.company.state,
                        verification_status=j.company.verification_status
                    )
                )
            )

        return items, total

    def create(self, data: JobCreate) -> Job:
        skills_json = json.dumps(data.required_skills) if data.required_skills else None
        job = Job(
            company_id=data.company_id,
            title=data.title,
            department=data.department,
            role_category=data.role_category,
            description=data.description,
            responsibilities=data.responsibilities,
            required_qualifications=data.required_qualifications,
            preferred_qualifications=data.preferred_qualifications,
            required_skills=skills_json,
            experience_min=data.experience_min,
            experience_max=data.experience_max,
            experience_label=data.experience_label,
            fresher_eligible=data.fresher_eligible,
            internship_eligible=data.internship_eligible,
            employment_type=data.employment_type,
            work_mode=data.work_mode,
            city=data.city,
            state=data.state,
            location_text=data.location_text,
            salary_min=data.salary_min,
            salary_max=data.salary_max,
            salary_currency=data.salary_currency,
            salary_period=data.salary_period,
            application_url=data.application_url,
            source_url=data.source_url,
            source_platform=data.source_platform,
            status=data.status or "open"
        )
        self.db.add(job)
        self.db.commit()
        self.db.refresh(job)
        return job
