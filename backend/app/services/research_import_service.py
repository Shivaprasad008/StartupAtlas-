import json
from datetime import datetime
from typing import Any, Dict, List
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.company import Company, CompanyIndustry, Industry
from app.models.job import Job
from app.utils.validators import slugify


def reconcile_company_hiring_statuses(db: Session) -> Dict[str, int]:
    """Recompute job_availability for every active company from live open jobs."""
    companies = db.query(Company).filter(Company.deleted_at.is_(None)).all()
    available = 0
    not_available = 0
    verification_required = 0

    for comp in companies:
        open_count = (
            db.query(Job)
            .filter(Job.company_id == comp.id, Job.status == "open", Job.deleted_at.is_(None))
            .count()
        )
        if open_count > 0:
            comp.job_availability = "AVAILABLE"
            available += 1
        elif comp.careers_url:
            if comp.job_availability != "VERIFICATION REQUIRED":
                comp.job_availability = "NOT AVAILABLE"
            if comp.job_availability == "NOT AVAILABLE":
                not_available += 1
            else:
                verification_required += 1
        else:
            comp.job_availability = "VERIFICATION REQUIRED"
            verification_required += 1

        if not comp.dpiit_recognition_status:
            comp.dpiit_recognition_status = "NOT_VERIFIED"

    db.commit()
    return {
        "total": len(companies),
        "available": available,
        "not_available": not_available,
        "verification_required": verification_required,
    }


def import_consolidated_research_records(db: Session, records: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Internal admin/developer importer for consolidated startup & job-availability JSON records
    extracted from the 8 research Excel workbooks. Deduplicates by normalized company name.
    """
    imported_companies = 0
    updated_companies = 0
    imported_jobs = 0

    for rec in records:
        name = (rec.get("company_name") or "").strip()
        if not name:
            continue

        comp = db.query(Company).filter(func.lower(Company.name) == name.lower()).first()
        is_new = comp is None
        if not comp:
            base_slug = slugify(name)
            slug = base_slug
            suffix = 1
            while db.query(Company).filter(Company.slug == slug).first():
                slug = f"{base_slug}-{suffix}"
                suffix += 1
            comp = Company(slug=slug, name=name)
            db.add(comp)
            imported_companies += 1
        else:
            updated_companies += 1

        locs = rec.get("locations_in_workbook") or []
        if locs and not comp.city:
            comp.city = str(locs[0])

        founders_list = [f for f in (rec.get("founders_in_workbook") or []) if f and f.lower() != "not listed"]
        if founders_list:
            comp.founders = ", ".join(founders_list)[:500]

        founded_list = rec.get("founded_in_workbook") or []
        if founded_list and not comp.founded_year:
            try:
                comp.founded_year = int(str(founded_list[0])[:4])
            except ValueError:
                pass

        stages = rec.get("stage_or_type_in_workbook") or []
        if stages and not comp.company_stage:
            comp.company_stage = str(stages[0])[:50]

        websites = rec.get("company_website_urls_from_workbook") or []
        if websites and not comp.website_url:
            comp.website_url = str(websites[0])

        if rec.get("official_careers_url"):
            comp.careers_url = str(rec["official_careers_url"])

        availability = (rec.get("job_availability_label") or rec.get("job_availability") or "VERIFICATION REQUIRED").upper()
        if availability not in ("AVAILABLE", "NOT AVAILABLE", "VERIFICATION REQUIRED"):
            availability = "VERIFICATION REQUIRED"
        comp.job_availability = availability
        comp.hiring_source = rec.get("job_source_url") or rec.get("job_portal_url") or comp.careers_url
        comp.dpiit_recognition_status = rec.get("dpiit_recognition_status") or "NOT_VERIFIED"
        comp.last_job_check = datetime.utcnow()
        comp.source_workbooks_json = json.dumps(rec.get("source_workbooks") or [])
        comp.source_notes = rec.get("job_availability_notes") or comp.source_notes

        if comp.website_url or comp.careers_url:
            if comp.verification_status in ("unverified", None, ""):
                comp.verification_status = "verified"
                comp.last_verified_at = datetime.utcnow()

        db.flush()

        # Link sector/industry
        for sec in rec.get("sectors_in_workbook") or []:
            sec_name = str(sec).strip()
            if not sec_name:
                continue
            ind_slug = slugify(sec_name)
            ind = db.query(Industry).filter(Industry.slug == ind_slug).first()
            if not ind:
                ind = Industry(name=sec_name, slug=ind_slug)
                db.add(ind)
                db.flush()
            exists_link = (
                db.query(CompanyIndustry)
                .filter(CompanyIndustry.company_id == comp.id, CompanyIndustry.industry_id == ind.id)
                .first()
            )
            if not exists_link:
                db.add(CompanyIndustry(company_id=comp.id, industry_id=ind.id, is_primary=is_new))

        # Import verified job listings without duplicates
        for jl in rec.get("job_listings") or []:
            j_title = (jl.get("job_title") or "").strip()
            j_url = (jl.get("listing_page_url") or comp.hiring_source or comp.careers_url or "").strip()
            if not j_title or not j_url:
                continue
            existing_job = (
                db.query(Job)
                .filter(Job.company_id == comp.id, func.lower(Job.title) == j_title.lower())
                .first()
            )
            if not existing_job:
                db.add(
                    Job(
                        company_id=comp.id,
                        title=j_title[:250],
                        city=comp.city,
                        state=comp.state,
                        location_text=comp.city or "India",
                        application_url=j_url[:1000],
                        careers_url=comp.careers_url,
                        source_platform=rec.get("job_source_type") or "official_careers",
                        status="open",
                        verification_status="verified" if jl.get("role_specific_application_url_verified") else "company_listing",
                        last_verified_at=datetime.utcnow(),
                    )
                )
                imported_jobs += 1

    db.commit()
    return {
        "imported_companies": imported_companies,
        "updated_companies": updated_companies,
        "imported_jobs": imported_jobs,
    }
