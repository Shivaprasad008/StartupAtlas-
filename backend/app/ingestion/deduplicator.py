from typing import Optional, Any
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from app.models.job import Job
from app.ingestion.normalizer import normalize_title

class JobDeduplicator:
    def __init__(self, db: Session):
        self.db = db

    def find_duplicate(self, company_id: str, title: str, application_url: Optional[str] = None, external_job_id: Optional[str] = None) -> Any:
        # Check by external job ID first
        if external_job_id:
            existing = self.db.query(Job).filter(
                Job.company_id == company_id,
                Job.external_job_id == external_job_id
            ).first()
            if existing:
                return existing

        # Check by canonical application URL
        if application_url:
            existing = self.db.query(Job).filter(
                Job.company_id == company_id,
                Job.application_url == application_url
            ).first()
            if existing:
                return existing

        # Check by normalized title
        norm_title = normalize_title(title)
        jobs = self.db.query(Job).filter(Job.company_id == company_id).all()
        for j in jobs:
            if normalize_title(j.title) == norm_title:
                return j

        return None

    def find_cross_source_duplicate(
        self,
        company_id: str,
        title: str,
        application_url: Optional[str] = None,
        external_job_id: Optional[str] = None,
        city: Optional[str] = None,
    ) -> Any:
        """Detect duplicates across portals, ATS feeds, and aggregators for the same company."""
        if external_job_id:
            existing = self.db.query(Job).filter(
                Job.company_id == company_id,
                Job.external_job_id == external_job_id,
                Job.deleted_at.is_(None),
            ).first()
            if existing:
                return existing

        if application_url:
            clean_url = application_url.strip().rstrip("/").split("?")[0].lower()
            candidates = self.db.query(Job).filter(
                Job.company_id == company_id,
                Job.application_url.isnot(None),
                Job.deleted_at.is_(None),
            ).all()
            for cand in candidates:
                cand_clean = (cand.application_url or "").strip().rstrip("/").split("?")[0].lower()
                if cand_clean and cand_clean == clean_url:
                    return cand

        norm_title = normalize_title(title)
        norm_city = (city or "").strip().lower()
        company_jobs = self.db.query(Job).filter(
            Job.company_id == company_id,
            Job.deleted_at.is_(None),
        ).all()
        for j in company_jobs:
            if normalize_title(j.title) != norm_title:
                continue
            j_city = (j.city or "").strip().lower()
            if not norm_city or not j_city or norm_city == j_city:
                return j

        return None
