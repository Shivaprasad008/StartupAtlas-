from typing import Any, Dict, List
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.company import Company, CompanyIndustry, Industry
from app.models.job import Job
from app.repositories.company_repository import CompanyRepository
from app.repositories.job_repository import JobRepository


class SearchService:
    def __init__(self, db: Session):
        self.db = db
        self.company_repo = CompanyRepository(db)
        self.job_repo = JobRepository(db)

    def _search_locations(self, q: str, limit: int) -> List[Dict[str, Any]]:
        tokens = [t.strip().lower() for t in q.split() if t.strip()]
        if not tokens:
            return []

        city_query = (
            self.db.query(
                Company.city,
                Company.state,
                func.count(Company.id).label("company_count"),
            )
            .filter(
                Company.deleted_at.is_(None),
                Company.city.isnot(None),
                Company.city != "",
            )
        )
        for tok in tokens:
            term = f"%{tok}%"
            city_query = city_query.filter(
                or_(func.lower(Company.city).like(term), func.lower(Company.state).like(term))
            )

        city_rows = (
            city_query.group_by(Company.city, Company.state)
            .order_by(func.count(Company.id).desc())
            .limit(limit)
            .all()
        )

        results: List[Dict[str, Any]] = []
        seen_cities = set()
        for r in city_rows:
            if not r.city:
                continue
            key = r.city.strip().lower()
            seen_cities.add(key)
            job_count = (
                self.db.query(func.count(Job.id))
                .filter(
                    Job.deleted_at.is_(None),
                    Job.status == "open",
                    func.lower(Job.city) == key,
                )
                .scalar()
                or 0
            )
            results.append({
                "location_type": "city",
                "city": r.city,
                "state": r.state,
                "label": r.city,
                "company_count": r.company_count,
                "job_count": job_count,
            })

        state_query = (
            self.db.query(
                Company.state,
                func.count(Company.id).label("company_count"),
            )
            .filter(
                Company.deleted_at.is_(None),
                Company.state.isnot(None),
                Company.state != "",
            )
        )
        for tok in tokens:
            state_query = state_query.filter(func.lower(Company.state).like(f"%{tok}%"))

        state_rows = (
            state_query.group_by(Company.state)
            .order_by(func.count(Company.id).desc())
            .limit(limit)
            .all()
        )
        for sr in state_rows:
            if not sr.state:
                continue
            s_key = sr.state.strip().lower()
            if s_key in seen_cities:
                continue
            job_count = (
                self.db.query(func.count(Job.id))
                .filter(
                    Job.deleted_at.is_(None),
                    Job.status == "open",
                    func.lower(Job.state) == s_key,
                )
                .scalar()
                or 0
            )
            results.append({
                "location_type": "state",
                "city": None,
                "state": sr.state,
                "label": sr.state,
                "company_count": sr.company_count,
                "job_count": job_count,
            })

        return results[:limit]

    def _search_industries(self, q: str, limit: int) -> List[Dict[str, Any]]:
        tokens = [t.strip().lower() for t in q.split() if t.strip()]
        if not tokens:
            return []
        ind_q = (
            self.db.query(
                Industry.id,
                Industry.name,
                Industry.slug,
                func.count(CompanyIndustry.id).label("company_count"),
            )
            .join(CompanyIndustry, Industry.id == CompanyIndustry.industry_id)
        )
        for tok in tokens:
            ind_q = ind_q.filter(func.lower(Industry.name).like(f"%{tok}%"))

        rows = ind_q.group_by(Industry.id).order_by(func.count(CompanyIndustry.id).desc()).limit(limit).all()
        return [
            {"id": r.id, "name": r.name, "slug": r.slug, "company_count": r.company_count}
            for r in rows
        ]

    def unified_search(self, q: str, page: int = 1, limit: int = 10) -> Dict[str, Any]:
        clean_q = q.strip()
        companies, total_companies = self.company_repo.list_companies(q=clean_q, page=page, limit=limit)
        jobs, total_jobs = self.job_repo.list_jobs(q=clean_q, page=page, limit=limit)
        locations = self._search_locations(clean_q, limit=limit)
        industries = self._search_industries(clean_q, limit=min(limit, 8))

        return {
            "query": clean_q,
            "companies": companies,
            "jobs": jobs,
            "locations": locations,
            "industries": industries,
            "total_companies": total_companies,
            "total_jobs": total_jobs,
            "total_locations": len(locations),
            "total_industries": len(industries),
            "page": page,
            "limit": limit,
        }
