import json
from typing import Optional
from sqlalchemy.orm import Session
from app.repositories.job_repository import JobRepository
from app.schemas.job import JobCreate, JobDetail, JobListItem, CompanyBrief

class JobService:
    def __init__(self, db: Session):
        self.repo = JobRepository(db)

    def get_job_by_id(self, job_id: str) -> Optional[JobDetail]:
        job = self.repo.get_by_id(job_id)
        if not job:
            return None

        skills = []
        if job.required_skills:
            try:
                skills = json.loads(job.required_skills)
            except Exception:
                skills = [s.strip() for s in job.required_skills.split(";") if s.strip()]

        preferred_skills = []
        if job.preferred_skills:
            try:
                preferred_skills = json.loads(job.preferred_skills)
            except Exception:
                preferred_skills = [s.strip() for s in job.preferred_skills.split(";") if s.strip()]

        return JobDetail(
            id=job.id,
            title=job.title,
            department=job.department,
            role_category=job.role_category,
            description=job.description,
            responsibilities=job.responsibilities,
            required_qualifications=job.required_qualifications,
            preferred_qualifications=job.preferred_qualifications,
            required_skills=skills,
            preferred_skills=preferred_skills,
            experience_min=job.experience_min,
            experience_max=job.experience_max,
            experience_label=job.experience_label,
            fresher_eligible=job.fresher_eligible,
            internship_eligible=job.internship_eligible,
            eligibility_label=job.eligibility_label,
            employment_type=job.employment_type,
            work_mode=job.work_mode,
            city=job.city or (job.company.city if job.company else None),
            state=job.state or (job.company.state if job.company else None),
            location_text=job.location_text,
            salary_min=job.salary_min,
            salary_max=job.salary_max,
            salary_currency=job.salary_currency,
            salary_period=job.salary_period,
            company_website_url=job.company.website_url if job.company else None,
            company_careers_url=job.company.careers_url if job.company else None,
            job_details_url=job.job_details_url or job.source_url,
            application_url=job.application_url,
            source_url=job.source_url,
            education_requirements=job.education_requirements,
            certifications=job.certifications,
            source_platform=job.source_platform,
            status=job.status,
            verification_status=job.verification_status or "Pending Manual Review",
            verification_error_details=job.verification_error_details,
            data_confidence=job.data_confidence or "medium",
            last_verified_at=job.last_verified_at,
            last_successful_verification=job.last_successful_verification,
            first_seen_at=job.first_seen_at,
            posted_at=job.posted_at,
            application_deadline=job.application_deadline,
            created_at=job.created_at,
            updated_at=job.updated_at,
            company=CompanyBrief(
                id=job.company.id,
                slug=job.company.slug,
                name=job.company.name,
                logo_url=job.company.logo_url,
                website_url=job.company.website_url,
                careers_url=job.company.careers_url,
                city=job.company.city,
                state=job.company.state,
                verification_status=job.company.verification_status
            )
        )

    def list_jobs(self, **kwargs):
        return self.repo.list_jobs(**kwargs)

    def get_diverse_featured_jobs(
        self,
        limit: int = 12,
        max_per_company: int = 2,
        q: Optional[str] = None,
        role_category: Optional[str] = None,
        fresher_only: Optional[bool] = None,
        employment_type: Optional[str] = None,
        work_mode: Optional[str] = None,
        city: Optional[str] = None,
        state: Optional[str] = None,
    ):
        """Return a company-diverse selection of open, verified/eligible jobs."""
        pool, total_eligible = self.repo.list_jobs(
            q=q,
            role_category=role_category,
            fresher_only=fresher_only,
            employment_type=employment_type,
            work_mode=work_mode,
            city=city,
            state=state,
            verified_only=True,
            has_apply_url=True,
            page=1,
            limit=max(100, limit * 8),
        )
        # Prioritize Verified Open ahead of Pending Verification while preserving recency
        pool_sorted = sorted(
            pool,
            key=lambda j: (
                0 if j.verification_status == "Verified Open" else 1,
                -(j.last_verified_at.timestamp() if j.last_verified_at else 0.0),
            ),
        )

        # Group jobs by company in priority order
        by_company = {}
        company_order = []
        for item in pool_sorted:
            cid = item.company.id if item.company else item.id
            if cid not in by_company:
                by_company[cid] = []
                company_order.append(cid)
            by_company[cid].append(item)

        selected = []
        counts = {}
        last_company_id = None

        # Round-robin passes up to max_per_company, avoiding adjacent same-company cards
        for _round in range(max_per_company):
            if len(selected) >= limit:
                break
            progressed = True
            while len(selected) < limit and progressed:
                progressed = False
                for cid in company_order:
                    if len(selected) >= limit:
                        break
                    if counts.get(cid, 0) >= max_per_company:
                        continue
                    if not by_company[cid]:
                        continue
                    if cid == last_company_id and any(
                        other_cid != last_company_id
                        and counts.get(other_cid, 0) < max_per_company
                        and by_company[other_cid]
                        for other_cid in company_order
                    ):
                        continue
                    selected.append(by_company[cid].pop(0))
                    counts[cid] = counts.get(cid, 0) + 1
                    last_company_id = cid
                    progressed = True
                    if _round == 0:
                        # In round 0, pick 1 per distinct company first before looping
                        continue

        distinct_companies = len({(j.company.id if j.company else j.id) for j in selected})
        return {
            "items": selected,
            "distinct_companies": distinct_companies,
            "total_eligible": total_eligible,
        }

    def create_job(self, data: JobCreate):
        return self.repo.create(data)

    @staticmethod
    def serialize_list_item(job) -> JobListItem:
        skills = []
        if job.required_skills:
            try:
                skills = json.loads(job.required_skills)
            except Exception:
                skills = [s.strip() for s in str(job.required_skills).split(";") if s.strip()]

        return JobListItem(
            id=job.id,
            title=job.title,
            department=job.department,
            role_category=job.role_category,
            experience_min=job.experience_min,
            experience_max=job.experience_max,
            experience_label=job.experience_label,
            fresher_eligible=bool(job.fresher_eligible),
            internship_eligible=bool(job.internship_eligible),
            eligibility_label=job.eligibility_label,
            employment_type=job.employment_type,
            work_mode=job.work_mode,
            city=job.city or (job.company.city if job.company else None),
            state=job.state or (job.company.state if job.company else None),
            location_text=job.location_text,
            salary_min=job.salary_min,
            salary_max=job.salary_max,
            salary_currency=job.salary_currency,
            salary_period=job.salary_period,
            required_skills=skills,
            company_website_url=job.company.website_url if job.company else None,
            company_careers_url=job.company.careers_url if job.company else None,
            job_details_url=job.job_details_url or job.source_url,
            application_url=job.application_url,
            source_platform=job.source_platform,
            status=job.status,
            verification_status=job.verification_status or "Pending Manual Review",
            verification_error_details=job.verification_error_details,
            data_confidence=job.data_confidence or "medium",
            last_verified_at=job.last_verified_at,
            last_successful_verification=job.last_successful_verification,
            first_seen_at=job.first_seen_at,
            company=CompanyBrief(
                id=job.company.id,
                slug=job.company.slug,
                name=job.company.name,
                logo_url=job.company.logo_url,
                website_url=job.company.website_url,
                careers_url=job.company.careers_url,
                city=job.company.city,
                state=job.company.state,
                verification_status=job.company.verification_status,
            ),
        )
