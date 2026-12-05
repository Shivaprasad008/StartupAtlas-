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
