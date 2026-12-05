from typing import Dict, Any
from sqlalchemy.orm import Session
from app.repositories.company_repository import CompanyRepository
from app.repositories.job_repository import JobRepository

class SearchService:
    def __init__(self, db: Session):
        self.company_repo = CompanyRepository(db)
        self.job_repo = JobRepository(db)

    def unified_search(self, q: str, limit: int = 10) -> Dict[str, Any]:
        companies, total_companies = self.company_repo.list_companies(q=q, limit=limit)
        jobs, total_jobs = self.job_repo.list_jobs(q=q, limit=limit)

        return {
            "query": q,
            "companies": companies,
            "jobs": jobs,
            "total_companies": total_companies,
            "total_jobs": total_jobs
        }
