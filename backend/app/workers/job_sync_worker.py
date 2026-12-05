import re
import json
import asyncio
from datetime import datetime, timedelta
from typing import Optional, Dict, Any, Tuple, List
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.db.session import SessionLocal
from app.db.base import utcnow
from app.models.source import DataSource
from app.models.sync_run import SyncRun
from app.models.company import Company
from app.models.job import Job
from app.collectors.base import BaseCollector
from app.collectors.greenhouse import GreenhouseCollector
from app.collectors.lever import LeverCollector
from app.collectors.ashby import AshbyCollector
from app.collectors.freshteam import FreshteamCollector
from app.collectors.smartrecruiters import SmartRecruitersCollector
from app.collectors.workable import WorkableCollector
from app.ingestion.deduplicator import JobDeduplicator
from app.core.logging import logger

def extract_ats_token_from_url(url: Optional[str]) -> Optional[str]:
    """Extract ATS board identifier/token from official career links."""
    if not url:
        return None
    url = url.strip()

    # Greenhouse: boards.greenhouse.io/{token} or greenhouse.io/embed/job_board?for={token}
    m = re.search(r'boards\.greenhouse\.io/([^/?#]+)', url, re.IGNORECASE)
    if m:
        return m.group(1)
    m = re.search(r'[?&]for=([^&#]+)', url, re.IGNORECASE)
    if m and "greenhouse" in url.lower():
        return m.group(1)

    # Lever: jobs.lever.co/{token}
    m = re.search(r'jobs\.lever\.co/([^/?#]+)', url, re.IGNORECASE)
    if m:
        return m.group(1)

    # Ashby: jobs.ashbyhq.com/{token}
    m = re.search(r'jobs\.ashbyhq\.com/([^/?#]+)', url, re.IGNORECASE)
    if m:
        return m.group(1)

    # Freshteam: {token}.freshteam.com
    m = re.search(r'([a-zA-Z0-9_-]+)\.freshteam\.com', url, re.IGNORECASE)
    if m:
        return m.group(1)

    # SmartRecruiters: jobs.smartrecruiters.com/{token}
    m = re.search(r'jobs\.smartrecruiters\.com/([^/?#]+)', url, re.IGNORECASE)
    if m:
        return m.group(1)

    # Workable: apply.workable.com/{token}
    m = re.search(r'apply\.workable\.com/([^/?#]+)', url, re.IGNORECASE)
    if m:
        return m.group(1)

    return None

def get_collector_for_company(company: Any) -> Tuple[Optional[BaseCollector], Optional[str], Optional[str]]:
    """
    Returns (collector, platform_name, board_token) for a company.
    Infers from ats_provider or careers_url.
    """
    provider = (company.ats_provider or "").lower()
    careers_url = company.careers_url or ""
    token = company.ats_board_token or extract_ats_token_from_url(careers_url)

    if provider == "greenhouse" or "greenhouse.io" in careers_url:
        return GreenhouseCollector(), "greenhouse", token or company.slug
    if provider == "lever" or "lever.co" in careers_url:
        return LeverCollector(), "lever", token or company.slug
    if provider == "ashby" or "ashbyhq.com" in careers_url:
        return AshbyCollector(), "ashby", token or company.slug
    if provider == "freshteam" or "freshteam.com" in careers_url:
        return FreshteamCollector(), "freshteam", token or extract_ats_token_from_url(careers_url) or company.slug
    if provider == "smartrecruiters" or "smartrecruiters.com" in careers_url:
        return SmartRecruitersCollector(), "smartrecruiters", token or extract_ats_token_from_url(careers_url) or company.slug
    if provider == "workable" or "workable.com" in careers_url:
        return WorkableCollector(), "workable", token or extract_ats_token_from_url(careers_url) or company.slug

    return None, None, None

def upsert_job_record(db: Session, deduplicator: JobDeduplicator, norm: Dict[str, Any], company: Any, source_id: Optional[str] = None) -> Tuple[bool, bool]:
    """
    Upsert normalized job record. Returns (was_created, was_updated).
    Important: Does NOT mark jobs as 'Verified Open' — that can only be done
    by the VerificationService after a real URL check succeeds.
    """
    title = norm.get("title", "").strip()
    if not title:
        return False, False

    app_url = norm.get("application_url")
    ext_id = norm.get("external_job_id")

    # Validate URL
    from app.utils.url_validator import validate_application_url
    url_valid, normalized_url, _url_err = validate_application_url(app_url)
    if url_valid and normalized_url:
        app_url = normalized_url

    # Use collector's verification_status (defaults to Pending Verification)
    import_status = norm.get("verification_status", "Pending Verification")

    existing: Any = deduplicator.find_duplicate(company.id, title, app_url, ext_id)
    if existing:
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
        existing.status = "open"
        existing.last_seen_at = utcnow()
        # Don't override existing verification status if it was already verified
        # Only update to better status, not worse
        if existing.verification_status in ("Link Error", "Closed", "Expired", "Pending Manual Review"):
            existing.verification_status = import_status
        return False, True
    else:
        req_skills = norm.get("required_skills")
        if isinstance(req_skills, (list, dict)):
            req_skills = json.dumps(req_skills)

        pref_skills = norm.get("preferred_skills")
        if isinstance(pref_skills, (list, dict)):
            pref_skills = json.dumps(pref_skills)

        new_job = Job(
            company_id=company.id,
            source_id=source_id,
            external_job_id=ext_id,
            source_platform=norm.get("source_platform"),
            title=title,
            department=norm.get("department"),
            role_category=norm.get("role_category"),
            description=norm.get("description"),
            responsibilities=norm.get("requirements"),
            required_skills=req_skills,
            preferred_skills=pref_skills,
            experience_min=norm.get("experience_min"),
            experience_max=norm.get("experience_max"),
            experience_label=norm.get("experience_label"),
            fresher_eligible=norm.get("fresher_eligible"),
            internship_eligible=norm.get("internship_eligible"),
            eligibility_label=norm.get("eligibility_label", "Eligibility Unclear"),
            education_requirements=norm.get("education_requirements"),
            employment_type=norm.get("employment_type", "full-time"),
            work_mode=norm.get("work_mode", "onsite"),
            city=norm.get("city") if not norm.get("is_pan_india") else None,
            state=norm.get("state") if not norm.get("is_pan_india") else "All India",
            country=norm.get("country", "India"),
            location_text=norm.get("location_text") or (f"{company.city}, {company.state}" if company.city else "India"),
            salary_min=norm.get("salary_min"),
            salary_max=norm.get("salary_max"),
            salary_currency=norm.get("salary_currency", "INR"),
            salary_period=norm.get("salary_period", "annual"),
            application_url=app_url,
            source_url=norm.get("source_url") or app_url,
            posted_at=norm.get("posted_at") or utcnow(),
            source_publication_date=norm.get("source_publication_date"),
            application_deadline=norm.get("application_deadline"),
            status="open",
            verification_status=import_status,
            data_confidence="medium",
            first_seen_at=utcnow(),
            last_seen_at=utcnow(),
            last_verified_at=None,
            last_successful_verification=None
        )
        db.add(new_job)
        return True, False

async def sync_company(db: Session, company: Any, source_id: Optional[str] = None) -> Dict[str, Any]:
    """Sync jobs for a single company from its official career feed."""
    collector, platform_name, token = get_collector_for_company(company)
    if not collector or not token:
        return {"success": False, "company": company.name, "error": "No supported ATS feed found"}

    deduplicator = JobDeduplicator(db)
    created_count = 0
    updated_count = 0

    try:
        raw_jobs = await collector.fetch_jobs(token)
        for rj in raw_jobs:
            norm = collector.normalize_job(rj, company.id)
            c, u = upsert_job_record(db, deduplicator, norm, company, source_id)
            if c:
                created_count += 1
            if u:
                updated_count += 1

        company.ats_provider = platform_name
        company.ats_board_token = token
        company.last_synced_at = utcnow()
        company.sync_error = None
        db.commit()

        return {
            "success": True,
            "company": company.name,
            "provider": platform_name,
            "token": token,
            "total_fetched": len(raw_jobs),
            "created": created_count,
            "updated": updated_count
        }
    except Exception as e:
        company.sync_error = str(e)
        db.commit()
        return {"success": False, "company": company.name, "error": str(e)}

async def run_sync_for_source(source_id: str):
    """Executes synchronization for a registered data source."""
    db: Session = SessionLocal()
    try:
        source = db.query(DataSource).filter(DataSource.id == source_id).first()
        if not source:
            logger.error(f"Source {source_id} not found")
            return

        sync_run: Any = SyncRun(source_id=source.id, status="running")
        db.add(sync_run)
        source.sync_status = "running"
        db.commit()
        db.refresh(sync_run)

        source_name_lower = source.name.lower()
        collector = None
        platform_name = None

        if "greenhouse" in source_name_lower:
            collector = GreenhouseCollector()
            platform_name = "greenhouse"
        elif "lever" in source_name_lower:
            collector = LeverCollector()
            platform_name = "lever"
        elif "ashby" in source_name_lower:
            collector = AshbyCollector()
            platform_name = "ashby"
        elif "freshteam" in source_name_lower:
            collector = FreshteamCollector()
            platform_name = "freshteam"

        if not collector or not platform_name:
            sync_run.status = "completed"
            sync_run.finished_at = utcnow()
            source.sync_status = "idle"
            source.last_sync_at = utcnow()
            db.commit()
            return

        candidates = db.query(Company).filter(
            or_(
                Company.ats_provider == platform_name,
                Company.careers_url.ilike(f"%{platform_name}%"),
                (Company.ats_board_token != None) & (Company.ats_provider == None)
            )
        ).all()

        deduplicator = JobDeduplicator(db)
        total_created = 0
        total_updated = 0
        error_logs = []

        for raw_comp in candidates:
            company: Any = raw_comp
            token = company.ats_board_token or extract_ats_token_from_url(company.careers_url) or company.slug
            try:
                raw_jobs = await collector.fetch_jobs(token)
                company_created = 0
                company_updated = 0

                for raw_job in raw_jobs:
                    norm = collector.normalize_job(raw_job, company.id)
                    created, updated = upsert_job_record(db, deduplicator, norm, company, source.id)
                    if created:
                        company_created += 1
                    if updated:
                        company_updated += 1

                company.ats_provider = platform_name
                company.ats_board_token = token
                company.last_synced_at = utcnow()
                company.sync_error = None
                db.commit()

                total_created += company_created
                total_updated += company_updated

            except Exception as comp_err:
                err_msg = f"{company.name} ({token}): {str(comp_err)}"
                error_logs.append(err_msg)
                company.sync_error = str(comp_err)
                db.rollback()

        sync_run.records_created = total_created
        sync_run.records_updated = total_updated
        sync_run.finished_at = utcnow()
        sync_run.status = "completed" if not error_logs or total_created > 0 else "failed"
        if error_logs:
            sync_run.error_summary = "\n".join(error_logs)[:1000]

        source.sync_status = "idle"
        source.last_sync_at = utcnow()
        db.commit()

    except Exception as e:
        logger.error(f"Sync failed for source {source_id}: {e}")
        db.rollback()
    finally:
        db.close()

async def sync_all_registered_companies(db: Session) -> Dict[str, Any]:
    """
    Discovers all companies with registered ATS providers or career URLs,
    fetches currently published positions, and returns an executive report.
    """
    companies = db.query(Company).filter(
        or_(
            Company.ats_provider.isnot(None),
            Company.careers_url.ilike("%greenhouse%"),
            Company.careers_url.ilike("%lever%"),
            Company.careers_url.ilike("%ashby%"),
            Company.careers_url.ilike("%freshteam%"),
            Company.careers_url.ilike("%smartrecruiters%"),
            Company.careers_url.ilike("%workable%"),
        )
    ).all()

    report = {
        "total_companies_evaluated": len(companies),
        "successful_syncs": 0,
        "failed_syncs": 0,
        "total_jobs_created": 0,
        "total_jobs_updated": 0,
        "details": []
    }

    for comp in companies:
        res = await sync_company(db, comp)
        if res.get("success"):
            report["successful_syncs"] += 1
            report["total_jobs_created"] += res.get("created", 0)
            report["total_jobs_updated"] += res.get("updated", 0)
        else:
            report["failed_syncs"] += 1
        report["details"].append(res)

    return report


def expire_stale_jobs(db: Session, max_age_days: int = 14) -> Dict[str, Any]:
    """
    Mark open jobs not seen in the last `max_age_days` as expired and reconcile
    company hiring availability counts.
    """
    from app.services.research_import_service import reconcile_company_hiring_statuses

    cutoff = utcnow() - timedelta(days=max_age_days)
    stale_jobs = (
        db.query(Job)
        .filter(
            Job.status == "open",
            Job.deleted_at.is_(None),
            Job.last_seen_at.isnot(None),
            Job.last_seen_at < cutoff,
        )
        .all()
    )
    for job in stale_jobs:
        job.status = "expired"
    db.commit()
    reconcile_summary = reconcile_company_hiring_statuses(db)
    return {
        "expired_jobs": len(stale_jobs),
        "max_age_days": max_age_days,
        "reconcile": reconcile_summary,
    }
