import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from app.ingestion.deduplicator import JobDeduplicator
from app.models.job import Job
from app.models.source import DataSource, SourceRecord
from app.services.startup_eligibility_service import StartupEligibilityService

OFFICIAL_ATS_PLATFORMS = {
    "greenhouse",
    "lever",
    "ashby",
    "smartrecruiters",
    "workable",
    "freshteam",
    "zoho_recruit",
    "official_careers",
}


class MultiSourceIngestionService:
    """Common ingestion pipeline for ATS feeds, aggregator APIs, and authorized job portals."""

    @staticmethod
    def ingest_normalized_jobs(
        db: Session,
        source_name: str,
        normalized_jobs: List[Dict[str, Any]],
        source_obj: Optional[DataSource] = None,
    ) -> Dict[str, Any]:
        deduplicator = JobDeduplicator(db)
        stats = {
            "jobs_discovered": len(normalized_jobs),
            "companies_matched": 0,
            "companies_pending_review": 0,
            "non_startup_excluded": 0,
            "duplicates_removed": 0,
            "eligible_jobs_imported": 0,
            "jobs_pending_company_review": 0,
        }

        matched_company_ids = set()
        pending_company_ids = set()

        for norm in normalized_jobs:
            company_name = (norm.get("company_name") or "").strip()
            company_id = norm.get("company_id")
            decision = "pending_review"
            company = None

            if company_id:
                from app.models.company import Company

                company = db.query(Company).filter(Company.id == company_id, Company.deleted_at.is_(None)).first()
                if company:
                    vs = (company.verification_status or "").lower()
                    if vs in {"not_eligible_general_employer", "inactive_or_closed"}:
                        decision = "excluded"
                    elif vs in {"verified", "dpiit_recognized", "state_gov_recognized", "incubator_backed", "verified_official_startup"}:
                        decision = "eligible"
                    else:
                        decision = "pending_review"
            else:
                decision, company = StartupEligibilityService.match_or_screen_employer(
                    db,
                    company_name=company_name,
                    website_url=norm.get("company_website_url"),
                    city=norm.get("city"),
                    state=norm.get("state"),
                    source_name=source_name,
                )

            if decision == "excluded" or not company:
                stats["non_startup_excluded"] += 1
                continue

            if decision == "eligible":
                matched_company_ids.add(company.id)
            else:
                pending_company_ids.add(company.id)

            title = (norm.get("title") or "").strip()
            app_url = (norm.get("application_url") or "").strip() or None
            ext_id = norm.get("external_job_id") or norm.get("external_id")
            city = norm.get("city")

            # Cross-source deduplication across official ATS, portals, and aggregators
            existing = deduplicator.find_cross_source_duplicate(
                company_id=company.id,
                title=title,
                application_url=app_url,
                external_job_id=ext_id,
                city=city,
            )

            now = datetime.now(timezone.utc).replace(tzinfo=None)
            source_platform = norm.get("source_platform") or source_name

            if existing:
                stats["duplicates_removed"] += 1
                existing.last_seen_at = now
                # Prefer official company ATS / career URL when current job uses an aggregator URL
                if (
                    source_platform in OFFICIAL_ATS_PLATFORMS
                    and (existing.source_platform or "") not in OFFICIAL_ATS_PLATFORMS
                    and app_url
                ):
                    existing.application_url = app_url
                    existing.source_platform = source_platform
                    existing.source_url = norm.get("source_url") or app_url
                db.add(
                    SourceRecord(
                        company_id=company.id,
                        source_name=source_platform,
                        source_url=norm.get("source_url") or app_url,
                        external_id=str(ext_id or existing.id),
                        raw_data=json.dumps({"canonical_job_id": existing.id, "title": title}),
                    )
                )
                continue

            skills = norm.get("required_skills") or []
            skills_str = json.dumps(skills) if isinstance(skills, list) else str(skills)

            job_verif = "Pending Verification" if decision == "eligible" else "Pending Manual Review"
            if norm.get("verification_status") == "Verified Open" and decision == "eligible":
                job_verif = "Verified Open"

            new_job = Job(
                company_id=company.id,
                source_id=source_obj.id if source_obj else None,
                external_job_id=ext_id,
                source_platform=source_platform,
                title=title,
                department=norm.get("department"),
                role_category=norm.get("role_category"),
                description=norm.get("description"),
                required_skills=skills_str,
                experience_min=norm.get("experience_min"),
                experience_max=norm.get("experience_max"),
                experience_label=norm.get("experience_label"),
                fresher_eligible=norm.get("fresher_eligible"),
                internship_eligible=norm.get("internship_eligible"),
                employment_type=norm.get("employment_type"),
                work_mode=norm.get("work_mode"),
                city=city or company.city,
                state=norm.get("state") or company.state,
                country=norm.get("country") or "India",
                location_text=norm.get("location_text"),
                application_url=app_url,
                source_url=norm.get("source_url") or app_url,
                education_requirements=norm.get("education_requirements"),
                status="open",
                lifecycle_status="live",
                verification_status=job_verif,
                last_verified_at=now,
            )
            db.add(new_job)
            db.flush()

            db.add(
                SourceRecord(
                    company_id=company.id,
                    source_name=source_platform,
                    source_url=norm.get("source_url") or app_url,
                    external_id=str(ext_id or new_job.id),
                    raw_data=json.dumps({"canonical_job_id": new_job.id, "title": title}),
                )
            )

            if decision == "eligible":
                stats["eligible_jobs_imported"] += 1
            else:
                stats["jobs_pending_company_review"] += 1

        db.commit()
        stats["companies_matched"] = len(matched_company_ids)
        stats["companies_pending_review"] = len(pending_company_ids)
        return stats
