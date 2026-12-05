import re
import json
import asyncio
from datetime import datetime
from typing import Dict, Any, List, Optional, Set, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_

from app.db.session import SessionLocal
from app.db.base import utcnow
from app.models.source import DataSource
from app.models.sync_run import SyncRun
from app.models.company import Company
from app.models.job import Job
from app.models.location_coverage import StateSyncCoverage
from app.collectors.adzuna import AdzunaCollector
from app.ingestion.deduplicator import JobDeduplicator
from app.core.config import settings
from app.core.logging import logger
from app.utils.location_registry import ALL_INDIAN_REGIONS
from app.utils.url_validator import validate_application_url

# Expanded search queries covering startup disciplines across India
SEARCH_DISCIPLINES = [
    "Software Developer",
    "Python Developer",
    "Java Developer",
    "Frontend Developer",
    "Backend Developer",
    "Full Stack Developer",
    "AI ML Engineer",
    "Data Analyst",
    "Data Scientist",
    "Data Engineer",
    "Product Analyst",
    "Product Manager",
    "UI UX Designer",
    "Digital Marketing",
    "Business Development",
    "HR Recruitment",
    "Finance Accounting",
    "Operations",
    "Customer Support",
    "Internship",
    "Fresher Graduate",
]

# All 28 States + 8 Union Territories (36 administrative locations)
SEARCH_LOCATIONS = list(ALL_INDIAN_REGIONS.keys())

class AdzunaSyncService:
    """
    Automated daily job ingestion and lifecycle reconciliation pipeline for Adzuna.
    Follows:
    - Rule A: Confirmed expired -> marked expired immediately
    - Rule B: Missing for 2 consecutive successful syncs -> marked stale and hidden from public feed
    - Rule C: Failed queries never expire jobs
    - Rule D: Source attribution and safe reconciliation
    """
    def __init__(self, db: Optional[Session] = None):
        self._db_passed = db is not None
        self.db = db or SessionLocal()
        self.collector = AdzunaCollector()
        self.deduplicator = JobDeduplicator(self.db)

    def close(self):
        if not self._db_passed and self.db:
            self.db.close()

    def get_or_create_adzuna_source(self) -> DataSource:
        """Ensure Adzuna DataSource record exists in the database."""
        source = self.db.query(DataSource).filter(
            or_(DataSource.name == "Adzuna Job Search API", DataSource.name.ilike("%adzuna%"))
        ).first()
        if not source:
            source = DataSource(
                name="Adzuna Job Search API",
                source_type="public_api",
                base_url="https://api.adzuna.com/v1/api/jobs/in/search",
                access_method="public_api",
                terms_notes="Adzuna Developer API terms with required 'Jobs by Adzuna' attribution badge.",
                sync_status="idle",
                source_health="healthy"
            )
            self.db.add(source)
            self.db.commit()
            self.db.refresh(source)
        return source

    def get_or_create_company(self, company_name: str, city: Optional[str] = None, state: Optional[str] = None) -> Company:
        """Find or create a Company record for the job employer."""
        clean_name = company_name.strip()
        slug = re.sub(r'[^a-z0-9]+', '-', clean_name.lower()).strip('-') or "startup"

        company = self.db.query(Company).filter(
            or_(Company.slug == slug, Company.name.ilike(clean_name))
        ).first()

        if not company:
            company = Company(
                slug=slug,
                name=clean_name,
                short_description=f"Hiring on StartupAtlas India via Adzuna feed.",
                city=city,
                state=state,
                country="India",
                verification_status="verified",
                source_notes="Auto-discovered via Adzuna Job Search API",
                created_at=utcnow(),
                updated_at=utcnow()
            )
            self.db.add(company)
            self.db.commit()
            self.db.refresh(company)

        return company

    def upsert_adzuna_job(self, norm: Dict[str, Any], company: Company, source_id: str) -> Tuple[bool, bool]:
        """
        Idempotent upsert of a normalized Adzuna job record.
        Returns (was_created, was_updated).
        """
        title = norm.get("title", "").strip()
        if not title:
            return False, False

        ext_id = norm.get("external_job_id")
        app_url = norm.get("application_url")

        # Validate URL
        url_valid, normalized_url, _ = validate_application_url(app_url)
        if url_valid and normalized_url:
            app_url = normalized_url

        existing: Any = self.deduplicator.find_duplicate(company.id, title, app_url, ext_id)
        if existing:
            # Update fields
            existing.title = title
            existing.department = norm.get("department") or existing.department
            existing.role_category = norm.get("role_category") or existing.role_category
            existing.description = norm.get("description") or existing.description
            existing.responsibilities = norm.get("requirements") or existing.responsibilities
            existing.work_mode = norm.get("work_mode") or existing.work_mode
            existing.employment_type = norm.get("employment_type") or existing.employment_type
            existing.city = norm.get("city") or existing.city
            existing.state = norm.get("state") or existing.state
            existing.salary_min = norm.get("salary_min") or existing.salary_min
            existing.salary_max = norm.get("salary_max") or existing.salary_max
            existing.application_url = app_url or existing.application_url
            existing.source_url = app_url or existing.source_url

            # Reset lifecycle status upon rediscovery
            existing.last_seen_at = utcnow()
            existing.consecutive_missing_syncs = 0
            existing.source_status = "active"
            existing.lifecycle_status = "live"
            existing.status = "open"
            existing.expired_at = None
            existing.expiration_reason = None
            return False, True
        else:
            new_job = Job(
                company_id=company.id,
                source_id=source_id,
                external_job_id=ext_id,
                source_platform="adzuna",
                title=title,
                department=norm.get("department"),
                role_category=norm.get("role_category"),
                description=norm.get("description"),
                responsibilities=norm.get("requirements"),
                experience_min=norm.get("experience_min"),
                experience_max=norm.get("experience_max"),
                experience_label=norm.get("experience_label"),
                fresher_eligible=norm.get("fresher_eligible"),
                internship_eligible=norm.get("internship_eligible"),
                eligibility_label=norm.get("eligibility_label", "Eligibility Unclear"),
                employment_type=norm.get("employment_type", "full-time"),
                work_mode=norm.get("work_mode", "not_specified"),
                city=norm.get("city") if not norm.get("is_pan_india") else None,
                state=norm.get("state") if not norm.get("is_pan_india") else "All India",
                country="India",
                location_text=norm.get("location_text") or "India",
                salary_min=norm.get("salary_min"),
                salary_max=norm.get("salary_max"),
                salary_currency="INR",
                salary_period="annual",
                application_url=app_url,
                source_url=app_url,
                posted_at=norm.get("posted_at") or utcnow(),
                source_publication_date=norm.get("source_publication_date") or utcnow(),
                status="open",
                lifecycle_status="live",
                source_status="active",
                consecutive_missing_syncs=0,
                verification_status="Verified Open",
                data_confidence="high",
                first_seen_at=utcnow(),
                last_seen_at=utcnow(),
                last_verified_at=utcnow(),
                last_successful_verification=utcnow()
            )
            self.db.add(new_job)
            return True, False

    def reconcile_missing_jobs(self, seen_external_ids: Set[str], search_completed: bool) -> int:
        """
        Reconcile previously imported Adzuna jobs.
        Rule B: If missing from 2 consecutive successful daily reconciliations, mark stale and hide.
        Rule C: If search was not completed, skip reconciliation to prevent false expirations.
        """
        if not search_completed:
            logger.warning("Search sync did not complete successfully. Skipping reconciliation (Rule C).")
            return 0

        # Query all active Adzuna jobs in database
        adzuna_jobs = self.db.query(Job).filter(
            Job.source_platform == "adzuna",
            Job.lifecycle_status.in_(["live", "verification_pending"]),
            Job.status == "open"
        ).all()

        expired_count = 0
        for job in adzuna_jobs:
            if job.external_job_id and job.external_job_id not in seen_external_ids:
                job.consecutive_missing_syncs = (job.consecutive_missing_syncs or 0) + 1
                job.source_status = "missing"

                # If missing for 2 consecutive sync runs, mark stale and hide
                if job.consecutive_missing_syncs >= 2:
                    job.lifecycle_status = "stale"
                    job.status = "closed"
                    job.expired_at = utcnow()
                    job.expiration_reason = "missing_consecutive_syncs"
                    job.verification_status = "Closed"
                    expired_count += 1
                    logger.info(f"Marked Adzuna job '{job.title}' ({job.id}) as stale/expired (consecutive missing = {job.consecutive_missing_syncs}).")

        self.db.commit()
        return expired_count

    def mark_job_confirmed_expired(self, job_id: str, reason: str = "confirmed_closed") -> bool:
        """
        Rule A: Confirmed expired by provider or validated destination -> remove from live feeds immediately.
        """
        job = self.db.query(Job).filter(Job.id == job_id).first()
        if not job:
            return False

        job.lifecycle_status = "expired"
        job.status = "closed"
        job.source_status = "expired"
        job.expired_at = utcnow()
        job.expiration_reason = reason
        job.verification_status = "Closed"
        self.db.commit()
        return True

    def ensure_all_36_coverage_rows(self) -> List[StateSyncCoverage]:
        """Ensure all 28 States and 8 Union Territories exist in state_sync_coverage."""
        rows: List[StateSyncCoverage] = []
        for name, meta in ALL_INDIAN_REGIONS.items():
            row = self.db.query(StateSyncCoverage).filter(StateSyncCoverage.state_name == name).first()
            if not row:
                row = StateSyncCoverage(
                    state_name=name,
                    code=meta["code"],
                    region_type=meta["type"],
                    cities_searched_json=json.dumps(meta.get("hubs", [])),
                    sync_status="pending",
                )
                self.db.add(row)
            rows.append(row)
        self.db.commit()
        self.refresh_all_state_aggregates()
        return self.db.query(StateSyncCoverage).order_by(StateSyncCoverage.state_name.asc()).all()

    def refresh_all_state_aggregates(self) -> None:
        """Recompute live verified, fresher, office, and company counts per state from actual DB jobs."""
        live_jobs = (
            self.db.query(Job)
            .filter(
                Job.deleted_at.is_(None),
                Job.status == "open",
                Job.lifecycle_status.notin_(["expired", "stale", "source_unavailable"]),
                ~Job.verification_status.in_(["Closed", "Expired", "Link Error"]),
            )
            .all()
        )
        by_state: Dict[str, Dict[str, Any]] = {
            name: {"live": 0, "fresher": 0, "office": 0, "companies": set()}
            for name in ALL_INDIAN_REGIONS
        }
        for j in live_jobs:
            st = j.state
            if st and st in by_state:
                bucket = by_state[st]
                bucket["live"] += 1
                if j.fresher_eligible:
                    bucket["fresher"] += 1
                if (j.work_mode or "").lower() in ("onsite", "work from office"):
                    bucket["office"] += 1
                if j.company_id:
                    bucket["companies"].add(j.company_id)

        for name, stats in by_state.items():
            row = self.db.query(StateSyncCoverage).filter(StateSyncCoverage.state_name == name).first()
            if row:
                row.live_jobs_verified = stats["live"]
                row.fresher_jobs = stats["fresher"]
                row.office_jobs = stats["office"]
                row.companies_count = len(stats["companies"])
        self.db.commit()

    async def run_state_sync(
        self,
        state_name: str,
        keywords: Optional[List[str]] = None,
        max_pages_per_query: int = 1,
        include_hub_cities: bool = True,
    ) -> Dict[str, Any]:
        """Run Adzuna search queue for a single Indian state or union territory."""
        self.ensure_all_36_coverage_rows()
        row = self.db.query(StateSyncCoverage).filter(StateSyncCoverage.state_name == state_name).first()
        if not row:
            return {"success": False, "state": state_name, "error": f"Unknown state/UT: {state_name}"}

        source = self.get_or_create_adzuna_source()
        meta = ALL_INDIAN_REGIONS.get(state_name, {})
        hubs = meta.get("hubs", []) if include_hub_cities else []
        where_targets = [state_name] + hubs[:3]
        queries = keywords or SEARCH_DISCIPLINES[:6]

        row.sync_status = "searching"
        row.last_attempt_at = utcnow()
        self.db.commit()

        created = 0
        updated = 0
        q_ok = 0
        q_fail = 0
        discovered = 0
        last_err: Optional[str] = None
        seen_ids: Set[str] = set()

        for what in queries:
            for where in where_targets:
                for page in range(1, max_pages_per_query + 1):
                    res = await self.collector.fetch_jobs(what=what, where=where, page=page)
                    if res.get("error"):
                        q_fail += 1
                        last_err = str(res["error"])
                        break
                    raw_jobs = res.get("results", [])
                    q_ok += 1
                    if not raw_jobs:
                        break
                    discovered += len(raw_jobs)
                    for rj in raw_jobs:
                        ext_id = str(rj.get("id") or "")
                        if ext_id:
                            seen_ids.add(ext_id)
                        company_name = (rj.get("company", {}).get("display_name") or "Startup").strip()
                        norm = self.collector.normalize_job(rj, company_id="")
                        if not norm.get("state"):
                            norm["state"] = state_name
                        company = self.get_or_create_company(company_name, norm.get("city"), norm.get("state"))
                        norm["company_id"] = company.id
                        c, u = self.upsert_adzuna_job(norm, company, source.id)
                        if c:
                            created += 1
                        if u:
                            updated += 1
                    self.db.commit()
                    await asyncio.sleep(0.3)

        row.cities_searched_json = json.dumps(where_targets)
        row.queries_completed = q_ok
        row.queries_failed = q_fail
        row.total_jobs_discovered = discovered
        if q_ok == 0 and q_fail > 0:
            row.sync_status = "failed"
            row.error_details = last_err
        elif discovered == 0 and created == 0:
            row.sync_status = "zero_results"
            row.last_successful_sync = utcnow()
            row.error_details = None
        else:
            row.sync_status = "completed"
            row.last_successful_sync = utcnow()
            row.error_details = last_err
        self.db.commit()
        self.refresh_all_state_aggregates()

        return {
            "success": q_ok > 0,
            "state": state_name,
            "sync_status": row.sync_status,
            "queries_completed": q_ok,
            "queries_failed": q_fail,
            "created": created,
            "updated": updated,
            "discovered": discovered,
            "error": last_err,
        }

    async def run_pan_india_sync(
        self,
        keywords: Optional[List[str]] = None,
        max_pages_per_query: int = 1,
    ) -> Dict[str, Any]:
        """Run scheduled Pan-India sync across all 28 States and 8 Union Territories."""
        self.ensure_all_36_coverage_rows()
        # Prioritize states currently below coverage target
        rows = (
            self.db.query(StateSyncCoverage)
            .order_by(StateSyncCoverage.live_jobs_verified.asc(), StateSyncCoverage.state_name.asc())
            .all()
        )
        results = []
        total_created = 0
        total_updated = 0
        completed_states = 0
        zero_states = []
        failed_states = []

        for r in rows:
            res = await self.run_state_sync(
                r.state_name,
                keywords=keywords,
                max_pages_per_query=max_pages_per_query,
                include_hub_cities=(r.live_jobs_verified < r.coverage_target),
            )
            results.append(res)
            total_created += res.get("created", 0)
            total_updated += res.get("updated", 0)
            if res.get("sync_status") == "completed":
                completed_states += 1
            elif res.get("sync_status") == "zero_results":
                zero_states.append(r.state_name)
            elif res.get("sync_status") == "failed":
                failed_states.append(r.state_name)

        return {
            "success": len(failed_states) < len(rows),
            "locations_configured": len(rows),
            "completed_states": completed_states,
            "zero_result_states": zero_states,
            "failed_states": failed_states,
            "created": total_created,
            "updated": total_updated,
        }

    async def run_sync(
        self,
        keywords: Optional[List[str]] = None,
        locations: Optional[List[str]] = None,
        max_pages_per_query: int = 2
    ) -> Dict[str, Any]:
        """
        Execute scheduled search plan across configured disciplines and all 36 Indian locations.
        Records query coverage, page counts, and errors in SyncRun & StateSyncCoverage.
        """
        if locations is None:
            return await self.run_pan_india_sync(keywords=keywords, max_pages_per_query=1)
        source = self.get_or_create_adzuna_source()
        sync_run = SyncRun(source_id=source.id, status="running")
        self.db.add(sync_run)
        source.sync_status = "running"
        self.db.commit()
        self.db.refresh(sync_run)

        queries_to_run = keywords or SEARCH_DISCIPLINES
        locs_to_run = locations or ["India"]

        created_total = 0
        updated_total = 0
        queries_completed = 0
        pages_fetched = 0
        errors: List[str] = []
        seen_external_ids: Set[str] = set()

        all_completed = True

        for what in queries_to_run:
            for where in locs_to_run:
                for page in range(1, max_pages_per_query + 1):
                    logger.info(f"Adzuna Sync: query='{what}', where='{where}', page={page}")
                    res = await self.collector.fetch_jobs(what=what, where=where, page=page)
                    pages_fetched += 1

                    if res.get("error"):
                        err_msg = f"Query '{what}' ({where}) page {page} error: {res['error']}"
                        errors.append(err_msg)
                        logger.warning(err_msg)
                        all_completed = False
                        break  # Stop paging on error for this query

                    raw_jobs = res.get("results", [])
                    if not raw_jobs:
                        break  # No more results for this query

                    for rj in raw_jobs:
                        ext_id = str(rj.get("id") or "")
                        if ext_id:
                            seen_external_ids.add(ext_id)

                        company_name = (rj.get("company", {}).get("display_name") or "Startup").strip()
                        norm = self.collector.normalize_job(rj, company_id="")
                        company = self.get_or_create_company(company_name, norm.get("city"), norm.get("state"))
                        norm["company_id"] = company.id

                        c, u = self.upsert_adzuna_job(norm, company, source.id)
                        if c:
                            created_total += 1
                        if u:
                            updated_total += 1

                    self.db.commit()

                    # Rate-limiting pause between queries to respect provider terms
                    await asyncio.sleep(0.5)

                queries_completed += 1

        # Reconcile expired jobs only if sync completed without critical errors
        expired_total = 0
        if all_completed and len(seen_external_ids) > 0:
            expired_total = self.reconcile_missing_jobs(seen_external_ids, search_completed=True)

        # Update SyncRun and DataSource status
        sync_run.finished_at = utcnow()
        sync_run.status = "completed" if all_completed else ("partial" if created_total > 0 else "failed")
        sync_run.records_created = created_total
        sync_run.records_updated = updated_total
        sync_run.records_expired = expired_total
        sync_run.queries_completed = queries_completed
        sync_run.pages_fetched = pages_fetched
        sync_run.error_summary = "; ".join(errors[:5]) if errors else None
        sync_run.details = json.dumps({
            "seen_unique_ids_count": len(seen_external_ids),
            "errors_count": len(errors),
            "disciplines_queried": len(queries_to_run),
            "locations_queried": len(locs_to_run)
        })

        source.sync_status = sync_run.status
        source.last_sync_at = utcnow()
        self.db.commit()

        # Propagate changes to Prisma DB for Next.js frontend
        self._sync_to_prisma()

        return {
            "success": all_completed or created_total > 0,
            "status": sync_run.status,
            "created": created_total,
            "updated": updated_total,
            "expired": expired_total,
            "queries_completed": queries_completed,
            "pages_fetched": pages_fetched,
            "seen_unique_jobs": len(seen_external_ids),
            "errors": errors
        }

    def _sync_to_prisma(self):
        """Invoke Prisma synchronizer so Next.js frontend has live synchronized data."""
        try:
            import subprocess
            import os
            root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
            script_path = os.path.join(root_dir, "scripts", "sync_prisma_from_backend.py")
            if os.path.exists(script_path):
                subprocess.run(["python", script_path], cwd=root_dir, capture_output=True, timeout=30)
                logger.info("Successfully mirrored synced jobs to Prisma dev.db")
        except Exception as e:
            logger.warning(f"Background Prisma sync skipped: {e}")
