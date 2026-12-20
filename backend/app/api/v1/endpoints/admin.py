import io
import csv
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query, Response
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.core.security import verify_admin_key
from app.core.config import settings
from app.services.company_service import CompanyService
from app.services.job_service import JobService
from app.services.verification_service import VerificationService
from app.schemas.company import CompanyCreate, CompanyDetail
from app.schemas.job import JobCreate, JobDetail
from app.ingestion.csv_importer import CsvImporter
from app.repositories.source_repository import SourceRepository
from app.models.job import Job
from app.models.company import Company
from app.models.source import DataSource
from app.workers.job_sync_worker import run_sync_for_source, sync_all_registered_companies

router = APIRouter(dependencies=[Depends(verify_admin_key)])

@router.post("/companies", response_model=CompanyDetail)
def create_company(data: CompanyCreate, db: Session = Depends(get_db)):
    service = CompanyService(db)
    comp = service.create_company(data)
    return service.get_company_by_slug(comp.slug)

@router.post("/jobs", response_model=JobDetail)
def create_job(data: JobCreate, db: Session = Depends(get_db)):
    service = JobService(db)
    job = service.create_job(data)
    return service.get_job_by_id(job.id)

@router.post("/import/companies")
async def import_companies_csv(
    file: UploadFile = File(...),
    dry_run: bool = Form(False),
    db: Session = Depends(get_db)
):
    contents = await file.read()
    try:
        text = contents.decode("utf-8")
    except UnicodeDecodeError:
        text = contents.decode("latin-1")

    importer = CsvImporter(db)
    result = importer.import_companies(text, dry_run=dry_run)
    return result

@router.post("/import/jobs")
async def import_jobs_csv(
    file: UploadFile = File(...),
    dry_run: bool = Form(False),
    db: Session = Depends(get_db)
):
    contents = await file.read()
    try:
        text = contents.decode("utf-8")
    except UnicodeDecodeError:
        text = contents.decode("latin-1")

    importer = CsvImporter(db)
    result = importer.import_jobs(text, dry_run=dry_run)
    return result

@router.post("/sync/all")
async def trigger_sync_all(db: Session = Depends(get_db)):
    """Triggers synchronizations for all registered ATS feeds and career portals."""
    report = await sync_all_registered_companies(db)
    return report

@router.post("/sync/adzuna")
async def trigger_adzuna_sync(db: Session = Depends(get_db)):
    """Triggers immediate Adzuna daily live-job sync and expiration reconciliation."""
    from app.services.adzuna_sync_service import AdzunaSyncService
    service = AdzunaSyncService(db)
    try:
        report = await service.run_sync()
        return report
    finally:
        service.close()

@router.get("/sync/status")
def get_sync_status(db: Session = Depends(get_db)):
    """Returns provider connection status, scheduler status, and last successful sync timestamp."""
    from app.workers.scheduler import scheduler
    from app.collectors.adzuna import AdzunaCollector
    from app.models.source import DataSource

    collector = AdzunaCollector()
    source = db.query(DataSource).filter(DataSource.name.ilike("%adzuna%")).first()

    return {
        "provider": {
            "name": "Adzuna Job Search API",
            "country": collector.country,
            "configured": collector.is_configured(),
            "enabled": settings.ADZUNA_ENABLED,
            "app_id_set": bool(collector.app_id),
            "app_key_set": bool(collector.app_key),
            "terms_attribution_required": True,
            "attribution_label": "Jobs by Adzuna"
        },
        "scheduler": scheduler.get_status(),
        "source_record": {
            "last_sync_at": source.last_sync_at if source else None,
            "sync_status": source.sync_status if source else "idle"
        }
    }

@router.post("/sync/{source_id}")
async def trigger_sync(source_id: str, db: Session = Depends(get_db)):
    source_repo = SourceRepository(db)
    source = source_repo.get_by_id(source_id)
    if not source:
        raise HTTPException(status_code=404, detail="Source not found")

    await run_sync_for_source(source_id)
    return {"message": f"Sync run triggered for {source.name}"}

@router.post("/verify/all")
async def trigger_verify_all(only_active: bool = Query(True), db: Session = Depends(get_db)):
    """Runs live URL verification across jobs."""
    v_service = VerificationService(db)
    report = await v_service.verify_all_jobs(only_active=only_active)
    return report

@router.post("/verify/job/{job_id}")
async def trigger_verify_single(job_id: str, db: Session = Depends(get_db)):
    """Reverifies a single job URL in real time."""
    v_service = VerificationService(db)
    res = await v_service.verify_job_url(job_id, admin_user="admin")
    return res

@router.get("/broken-links")
def get_broken_links(db: Session = Depends(get_db)):
    """Retrieves all jobs with broken application links or needing reverification."""
    jobs = db.query(Job).join(Company).filter(
        Job.verification_status.in_(["Link Error", "Needs Reverification", "Closed", "Expired"])
    ).all()

    return [
        {
            "id": j.id,
            "title": j.title,
            "company_name": j.company.name if j.company else "Unknown",
            "company_slug": j.company.slug if j.company else "",
            "careers_url": j.company.careers_url if j.company else None,
            "fallback_careers_url": j.company.careers_url if j.company else None,
            "application_url": j.application_url,
            "verification_status": j.verification_status,
            "verification_error_details": j.verification_error_details,
            "last_verified_at": j.last_verified_at
        }
        for j in jobs
    ]

@router.get("/verification-summary")
def get_verification_summary(db: Session = Depends(get_db)):
    """Summary dashboard of source health, verified jobs, and verification failures."""
    total_jobs = db.query(Job).count()
    verified_open = db.query(Job).filter(Job.verification_status == "Verified Open").count()
    link_errors = db.query(Job).filter(Job.verification_status == "Link Error").count()
    needs_review = db.query(Job).filter(Job.verification_status.in_(["Needs Reverification", "Pending Manual Review"])).count()
    closed = db.query(Job).filter(Job.verification_status.in_(["Closed", "Expired"])).count()

    companies = db.query(Company).all()
    sources = db.query(DataSource).all()

    return {
        "metrics": {
            "total_jobs": total_jobs,
            "verified_open": verified_open,
            "link_errors": link_errors,
            "needs_review": needs_review,
            "closed": closed,
            "verification_rate_pct": round((verified_open / total_jobs * 100), 1) if total_jobs > 0 else 0
        },
        "sources": [
            {
                "id": s.id,
                "name": s.name,
                "source_type": s.source_type,
                "sync_status": s.sync_status,
                "last_sync_at": s.last_sync_at,
                "source_health": getattr(s, "source_health", "healthy")
            }
            for s in sources
        ],
        "companies_with_ats": [
            {
                "name": c.name,
                "provider": c.ats_provider,
                "token": c.ats_board_token,
                "careers_url": c.careers_url,
                "last_synced_at": c.last_synced_at,
                "sync_error": c.sync_error
            }
            for c in companies if c.ats_provider or c.careers_url
        ]
    }

@router.get("/export/verified-jobs-csv")
def export_verified_jobs_csv(db: Session = Depends(get_db)):
    """Exports only verified open jobs with authoritative application URLs."""
    jobs = db.query(Job).join(Company).filter(
        Job.verification_status == "Verified Open",
        Job.status == "open"
    ).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "job_id", "title", "company", "location", "employment_type", "work_mode",
        "experience_label", "fresher_eligible", "application_url", "careers_portal",
        "last_verified_at"
    ])

    for j in jobs:
        writer.writerow([
            j.id,
            j.title,
            j.company.name if j.company else "",
            j.location_text or f"{j.city}, {j.state}",
            j.employment_type,
            j.work_mode,
            j.experience_label,
            j.fresher_eligible,
            j.application_url,
            j.company.careers_url if j.company else "",
            j.last_verified_at.isoformat() if j.last_verified_at else ""
        ])

    csv_data = output.getvalue()
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=verified_startup_jobs_india.csv"}
    )

@router.get("/sync-runs")
def list_sync_runs(db: Session = Depends(get_db)):
    source_repo = SourceRepository(db)
    runs = source_repo.list_sync_runs()
    return [
        {
            "id": r.id,
            "source_name": r.source.name if r.source else "Unknown",
            "started_at": r.started_at,
            "finished_at": r.finished_at,
            "status": r.status,
            "records_created": r.records_created,
            "records_updated": r.records_updated,
            "records_expired": getattr(r, "records_expired", 0),
            "queries_completed": getattr(r, "queries_completed", 0),
            "pages_fetched": getattr(r, "pages_fetched", 0),
            "error_summary": r.error_summary
        }
        for r in runs
    ]

@router.get("/sources")
def list_sources(db: Session = Depends(get_db)):
    source_repo = SourceRepository(db)
    return source_repo.list_sources()


@router.get("/coverage")
def get_pan_india_coverage(db: Session = Depends(get_db)):
    """Pan-India Job Coverage Monitor for all 28 States and 8 Union Territories."""
    from app.services.adzuna_sync_service import AdzunaSyncService
    svc = AdzunaSyncService(db)
    rows = svc.ensure_all_36_coverage_rows()
    return {
        "total_locations": len(rows),
        "locations_with_jobs": sum(1 for r in rows if r.live_jobs_verified > 0),
        "zero_result_locations": sum(1 for r in rows if r.sync_status == "zero_results"),
        "failed_locations": sum(1 for r in rows if r.sync_status == "failed"),
        "pending_locations": sum(1 for r in rows if r.sync_status == "pending"),
        "items": [
            {
                "id": r.id,
                "state_name": r.state_name,
                "code": r.code,
                "region_type": r.region_type,
                "cities_searched": r.cities_searched_json,
                "queries_completed": r.queries_completed,
                "queries_failed": r.queries_failed,
                "total_jobs_discovered": r.total_jobs_discovered,
                "live_jobs_verified": r.live_jobs_verified,
                "fresher_jobs": r.fresher_jobs,
                "office_jobs": r.office_jobs,
                "companies_count": r.companies_count,
                "coverage_target": r.coverage_target,
                "last_successful_sync": r.last_successful_sync,
                "last_attempt_at": r.last_attempt_at,
                "sync_status": r.sync_status,
                "error_details": r.error_details,
            }
            for r in rows
        ],
    }


@router.post("/coverage/sync/{state_name}")
async def sync_single_state(state_name: str, db: Session = Depends(get_db)):
    """Trigger Adzuna search queue for a single Indian State or Union Territory."""
    from app.services.adzuna_sync_service import AdzunaSyncService
    svc = AdzunaSyncService(db)
    return await svc.run_state_sync(state_name)


@router.post("/coverage/sync-all")
async def sync_all_36_locations(db: Session = Depends(get_db)):
    """Trigger Pan-India Adzuna search queue across all 28 States and 8 Union Territories."""
    from app.services.adzuna_sync_service import AdzunaSyncService
    svc = AdzunaSyncService(db)
    return await svc.run_pan_india_sync()


@router.get("/company-locations")
def get_company_locations_monitor(db: Session = Depends(get_db)):
    """India Company Location Monitor dashboard data."""
    from app.services.company_location_service import CompanyLocationService
    return CompanyLocationService.get_location_monitor(db)


@router.post("/company-locations/sync")
def sync_company_locations(db: Session = Depends(get_db)):
    """Discover and verify company headquarters, branches, and separate job locations."""
    from app.services.company_location_service import CompanyLocationService
    return CompanyLocationService.sync_all_company_and_job_locations(db)


@router.post("/company-locations/geocode")
async def geocode_company_locations(db: Session = Depends(get_db)):
    """Resolve verified office addresses using Google Geocoding API when configured."""
    from app.services.company_location_service import CompanyLocationService
    return await CompanyLocationService.geocode_pending_offices(db)


@router.post("/company-locations/{office_id}/verify")
def verify_company_office_location(office_id: str, db: Session = Depends(get_db)):
    """Mark a company office location as verified."""
    from app.models.company_locations import CompanyOfficeLocation
    from app.db.base import utcnow
    office = db.query(CompanyOfficeLocation).filter(CompanyOfficeLocation.id == office_id).first()
    if not office:
        raise HTTPException(status_code=404, detail="Office location not found")
    office.verification_status = "verified"
    office.last_checked_at = utcnow()
    db.commit()
    return {"success": True, "id": office.id, "verification_status": office.verification_status}


@router.post("/company-assets/generate")
def generate_company_assets(db: Session = Depends(get_db)):
    """Populate official company logos and generate unique 2D cartoon illustrations per company."""
    from app.services.company_location_service import CompanyLocationService
    return CompanyLocationService.generate_all_company_assets(db)


@router.post("/import-research-data")
def import_research_data(records: List[Dict[str, Any]], db: Session = Depends(get_db)):
    """Internal admin-only importer for consolidated startup & job-availability research records."""
    from app.services.research_import_service import import_consolidated_research_records, reconcile_company_hiring_statuses
    res = import_consolidated_research_records(db, records)
    summary = reconcile_company_hiring_statuses(db)
    return {**res, "summary": summary}


@router.post("/hiring-check")
def run_hiring_check(db: Session = Depends(get_db)):
    """Recompute hiring availability status across all companies from verified live jobs."""
    from app.services.research_import_service import reconcile_company_hiring_statuses
    return reconcile_company_hiring_statuses(db)


@router.get("/hiring-summary")
def get_hiring_summary(db: Session = Depends(get_db)):
    """Return company verification and job availability metrics for the admin dashboard."""
    total_companies = db.query(Company).filter(Company.deleted_at.is_(None)).count()
    verified_companies = db.query(Company).filter(Company.deleted_at.is_(None), Company.verification_status == "verified").count()
    available_companies = db.query(Company).filter(Company.deleted_at.is_(None), Company.job_availability == "AVAILABLE").count()
    not_available_companies = db.query(Company).filter(Company.deleted_at.is_(None), Company.job_availability == "NOT AVAILABLE").count()
    verification_required = db.query(Company).filter(Company.deleted_at.is_(None), Company.job_availability == "VERIFICATION REQUIRED").count()
    active_jobs = db.query(Job).filter(Job.deleted_at.is_(None), Job.status == "open").count()
    return {
        "total_companies": total_companies,
        "verified_companies": verified_companies,
        "available_companies": available_companies,
        "not_available_companies": not_available_companies,
        "verification_required": verification_required,
        "active_jobs": active_jobs,
    }


@router.get("/register/summary")
def register_summary(db: Session = Depends(get_db)):
    """Return discovery-layer national startup register metrics."""
    from app.services.national_register_service import get_register_summary
    return get_register_summary(db)


@router.post("/register/import")
def import_register_json(
    records: List[Dict[str, Any]],
    source_name: str = Query("licensed_register"),
    snapshot_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Bulk-import licensed national startup register records with CIN/domain deduplication."""
    from app.services.national_register_service import ingest_register_records
    return ingest_register_records(db, records, source_name=source_name, snapshot_date=snapshot_date)


@router.post("/jobs/expire-stale")
def expire_stale_jobs_endpoint(
    max_age_days: int = Query(14, ge=1, le=90),
    db: Session = Depends(get_db),
):
    """Expire open jobs not seen in the last `max_age_days` and reconcile company hiring counts."""
    from app.workers.job_sync_worker import expire_stale_jobs
    return expire_stale_jobs(db, max_age_days=max_age_days)


@router.get("/pan-india/sources")
def list_pan_india_sources():
    """Return the structured Pan-India startup & job discovery source registry."""
    from app.utils.pan_india_sources import PAN_INDIA_DISCOVERY_SOURCES
    return {"total_sources": len(PAN_INDIA_DISCOVERY_SOURCES), "sources": PAN_INDIA_DISCOVERY_SOURCES}


@router.get("/pan-india/report")
def get_pan_india_quality_report(db: Session = Depends(get_db)):
    """Return state-wise collection coverage and GPS/verification data quality metrics."""
    from app.services.pan_india_export_service import build_pan_india_quality_report
    return build_pan_india_quality_report(db)


@router.get("/pan-india/export/{dataset}")
def export_pan_india_csv(dataset: str, db: Session = Depends(get_db)):
    """Download one of the 6 Pan-India real-data CSV exports."""
    from app.services.pan_india_export_service import generate_dataset_csv
    try:
        filename, csv_text = generate_dataset_csv(db, dataset)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/sources/registry")
def get_multi_source_registry(db: Session = Depends(get_db)):
    """Return full source connector registry (ATS, aggregators, and job portals) without exposing secrets."""
    from app.collectors.portal_adapters import SOURCE_CONNECTOR_SPECS
    from app.core.config import settings
    from app.models.sync_run import SyncRun

    db_sources = {s.name.lower(): s for s in db.query(DataSource).all()}
    pending_companies = (
        db.query(Company)
        .filter(
            Company.deleted_at.is_(None),
            Company.verification_status.in_(["unverified_public_lead", "company_submitted_pending"]),
        )
        .count()
    )

    items = []
    for spec in SOURCE_CONNECTOR_SPECS:
        ds = db_sources.get(spec.name.lower())
        latest_run = (
            db.query(SyncRun)
            .filter(SyncRun.source_id == ds.id)
            .order_by(SyncRun.started_at.desc())
            .first()
            if ds
            else None
        )
        if spec.key == "adzuna":
            api_configured = bool(settings.ADZUNA_APP_ID and settings.ADZUNA_APP_KEY)
        elif spec.key == "jooble":
            api_configured = bool(settings.JOOBLE_API_KEY)
        else:
            api_configured = not spec.requires_credentials

        is_enabled = spec.default_enabled if not ds else (ds.sync_status != "disabled" and spec.permission_status != "requires_partner_api")
        items.append({
            "key": spec.key,
            "name": spec.name,
            "source_type": spec.source_type,
            "access_method": spec.access_method,
            "base_url": spec.base_url,
            "api_configured": api_configured,
            "permission_status": spec.permission_status,
            "is_enabled": is_enabled,
            "last_successful_sync": ds.last_sync_at.isoformat() if (ds and ds.last_sync_at) else None,
            "last_error": latest_run.error_summary if latest_run else None,
            "jobs_discovered": (latest_run.records_created + latest_run.records_updated) if latest_run else 0,
            "new_jobs_imported": latest_run.records_created if latest_run else 0,
            "duplicates_removed": latest_run.records_flagged if latest_run else 0,
            "expired_jobs": latest_run.records_expired if latest_run else 0,
            "terms_notes": spec.terms_notes,
        })

    return {
        "total_connectors": len(items),
        "companies_awaiting_verification": pending_companies,
        "connectors": items,
    }


@router.post("/sources/{key}/toggle")
def toggle_source_connector(key: str, enabled: bool = Query(...), db: Session = Depends(get_db)):
    """Enable or disable a source connector; restricted portals cannot be enabled without authorization."""
    from app.collectors.portal_adapters import get_connector_spec

    spec = get_connector_spec(key)
    if not spec:
        raise HTTPException(status_code=404, detail=f"Unknown source connector: {key}")
    if enabled and spec.permission_status == "requires_partner_api":
        raise HTTPException(
            status_code=403,
            detail=f"{spec.name} requires an authorized partner API/feed agreement before enabling.",
        )

    ds = db.query(DataSource).filter(DataSource.name == spec.name).first()
    if not ds:
        ds = DataSource(
            name=spec.name,
            source_type=spec.source_type,
            base_url=spec.base_url,
            access_method=spec.access_method,
            terms_notes=spec.terms_notes,
            sync_status="idle" if enabled else "disabled",
            source_health="healthy",
        )
        db.add(ds)
    else:
        ds.sync_status = "idle" if enabled else "disabled"
    db.commit()
    return {"key": spec.key, "name": spec.name, "is_enabled": enabled}


@router.post("/sources/jooble/sync")
async def trigger_jooble_sync(
    keywords: str = Query("startup python developer"),
    location: str = Query("India"),
    page: int = Query(1, ge=1, le=10),
    db: Session = Depends(get_db),
):
    """Run an authorized Jooble API search and ingest through the startup-only deduplication pipeline."""
    from app.collectors.jooble import JoobleCollector
    from app.services.multi_source_ingestion_service import MultiSourceIngestionService

    collector = JoobleCollector()
    if not collector.is_configured:
        raise HTTPException(status_code=400, detail="JOOBLE_API_KEY is not configured on the server.")

    raw_jobs = await collector.fetch_jobs(keywords=keywords, location=location, page=page)
    normalized = [collector.normalize_job(j) for j in raw_jobs]
    ds = db.query(DataSource).filter(DataSource.name == "Jooble Job Search API").first()
    result = MultiSourceIngestionService.ingest_normalized_jobs(db, "jooble", normalized, source_obj=ds)
    return {"source": "jooble", **result}


@router.get("/companies/review-queue")
def list_company_review_queue(
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """List candidate startups awaiting admin eligibility verification."""
    rows = (
        db.query(Company)
        .filter(
            Company.deleted_at.is_(None),
            Company.verification_status.in_(["unverified_public_lead", "company_submitted_pending"]),
        )
        .order_by(Company.created_at.desc())
        .limit(limit)
        .all()
    )
    return {
        "total": len(rows),
        "items": [
            {
                "id": c.id,
                "name": c.name,
                "slug": c.slug,
                "website_url": c.website_url,
                "city": c.city,
                "state": c.state,
                "verification_status": c.verification_status,
                "source_notes": c.source_notes,
                "created_at": c.created_at.isoformat() if c.created_at else None,
            }
            for c in rows
        ],
    }


@router.post("/companies/{company_id}/review")
def review_candidate_company(
    company_id: str,
    verification_status: str = Query(...),
    db: Session = Depends(get_db),
):
    """Approve a candidate startup or exclude a non-startup general employer."""
    allowed = {
        "dpiit_recognized",
        "state_gov_recognized",
        "incubator_backed",
        "verified_official_startup",
        "not_eligible_general_employer",
    }
    if verification_status not in allowed:
        raise HTTPException(status_code=400, detail=f"Invalid verification_status. Allowed: {sorted(allowed)}")

    company = db.query(Company).filter(Company.id == company_id, Company.deleted_at.is_(None)).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")

    company.verification_status = verification_status
    if verification_status == "not_eligible_general_employer":
        company.operating_status = "excluded"
        company.job_availability = "NOT AVAILABLE"
    else:
        company.operating_status = "active"
    db.commit()
    return {"id": company.id, "name": company.name, "verification_status": company.verification_status}


@router.get("/users/analytics")
def get_admin_user_analytics(db: Session = Depends(get_db)):
    """Return user registration metrics, signup-method breakdowns, and trends."""
    from app.services.admin_user_service import AdminUserService
    return AdminUserService.get_analytics(db)


@router.get("/users")
def list_admin_users(
    q: Optional[str] = Query(None),
    signup_method: Optional[str] = Query(None),
    registration_source: Optional[str] = Query(None),
    email_verified: Optional[bool] = Query(None),
    account_status: Optional[str] = Query(None),
    role: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Server-side filtered, paginated user registration list (excludes passwords/secrets)."""
    from app.services.admin_user_service import AdminUserService
    return AdminUserService.list_users(
        db=db,
        q=q,
        signup_method=signup_method,
        registration_source=registration_source,
        email_verified=email_verified,
        account_status=account_status,
        role=role,
        date_from=date_from,
        date_to=date_to,
        page=page,
        limit=limit,
    )


@router.get("/users/export")
def export_admin_users_xlsx(
    q: Optional[str] = Query(None),
    signup_method: Optional[str] = Query(None),
    registration_source: Optional[str] = Query(None),
    email_verified: Optional[bool] = Query(None),
    account_status: Optional[str] = Query(None),
    role: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Generate and stream a sanitized .xlsx registration report (never includes passwords/hashes)."""
    from app.services.admin_user_service import AdminUserService
    xlsx_bytes, filename = AdminUserService.export_users_xlsx(
        db=db,
        q=q,
        signup_method=signup_method,
        registration_source=registration_source,
        email_verified=email_verified,
        account_status=account_status,
        role=role,
        date_from=date_from,
        date_to=date_to,
    )
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/users/{user_id}")
def get_admin_user_detail(user_id: str, db: Session = Depends(get_db)):
    """Return single user registration details (excludes passwords/secrets)."""
    from app.models.user import User
    from app.services.admin_user_service import _serialize_user_admin
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return _serialize_user_admin(user)


@router.patch("/users/{user_id}/status")
def update_admin_user_status(
    user_id: str,
    account_status: Optional[str] = Query(None),
    email_verified: Optional[bool] = Query(None),
    db: Session = Depends(get_db),
):
    """Update account_status (active/suspended) or email_verified flag with audit log."""
    import json as _json
    from app.models.user import AdminAuditLog, User
    from app.services.admin_user_service import _serialize_user_admin

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if account_status is not None:
        norm = account_status.strip().lower()
        if norm not in {"active", "suspended"}:
            raise HTTPException(status_code=400, detail="account_status must be 'active' or 'suspended'")
        user.account_status = norm

    if email_verified is not None:
        user.email_verified = email_verified

    db.add(
        AdminAuditLog(
            admin_actor="admin_api_key",
            action="update_user_status",
            filters_json=_json.dumps({"user_id": user.id, "account_status": user.account_status, "email_verified": user.email_verified}),
            record_count=1,
            result="success",
        )
    )
    db.commit()
    db.refresh(user)
    return _serialize_user_admin(user)
