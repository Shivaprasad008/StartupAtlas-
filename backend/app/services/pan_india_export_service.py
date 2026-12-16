import csv
import io
import os
from typing import Any, Dict, List, Tuple
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.company import Company
from app.models.company_locations import CompanyOfficeLocation
from app.models.job import Job
from app.utils.location_registry import ALL_INDIAN_REGIONS, DPIIT_STATE_BENCHMARKS

EXPORT_DATASETS = {
    "company_directory": "india_company_directory.csv",
    "company_offices": "india_company_offices.csv",
    "company_gps": "india_company_gps.csv",
    "startup_jobs": "india_startup_jobs.csv",
    "state_coverage": "india_state_coverage.csv",
    "data_quality_report": "india_data_quality_report.csv",
}


def build_pan_india_quality_report(db: Session) -> Dict[str, Any]:
    companies = db.query(Company).filter(Company.deleted_at.is_(None)).all()
    offices = db.query(CompanyOfficeLocation).all()
    jobs = db.query(Job).filter(Job.deleted_at.is_(None)).all()
    open_jobs = [j for j in jobs if j.status == "open"]

    exact_gps = sum(1 for o in offices if o.location_accuracy in {"exact_building", "verified_street"} and o.latitude is not None)
    approx_gps = sum(1 for o in offices if o.location_accuracy == "approximate_locality" and o.latitude is not None)
    city_only_gps = sum(1 for o in offices if o.location_accuracy in {"city_only", "district_only"} and o.latitude is not None)
    missing_address = sum(1 for o in offices if not (o.complete_address or o.address))

    state_rows: List[Dict[str, Any]] = []
    for state_name, meta in ALL_INDIAN_REGIONS.items():
        s_lower = state_name.lower()
        s_comps = [c for c in companies if (c.state or "").strip().lower() == s_lower]
        s_verified = sum(1 for c in s_comps if c.verification_status == "verified")
        s_offices = [o for o in offices if (o.state or "").strip().lower() == s_lower]
        s_exact = sum(1 for o in s_offices if o.location_accuracy in {"exact_building", "verified_street"})
        s_open_jobs = [j for j in open_jobs if (j.state or "").strip().lower() == s_lower]
        s_verified_jobs = sum(1 for j in s_open_jobs if j.verification_status == "Verified Open")

        state_rows.append({
            "state": state_name,
            "code": meta.get("code", ""),
            "region_type": meta.get("type", "state"),
            "dpiit_official_benchmark_june_2026": DPIIT_STATE_BENCHMARKS.get(state_name, 0),
            "companies_discovered": len(s_comps),
            "verified_companies": s_verified,
            "unverified_companies": len(s_comps) - s_verified,
            "offices_collected": len(s_offices),
            "exact_gps_offices": s_exact,
            "active_jobs": len(s_open_jobs),
            "verified_jobs": s_verified_jobs,
        })

    return {
        "summary": {
            "total_companies": len(companies),
            "verified_companies": sum(1 for c in companies if c.verification_status == "verified"),
            "offices_collected": len(offices),
            "exact_gps_locations": exact_gps,
            "approximate_locations": approx_gps,
            "city_or_district_only_locations": city_only_gps,
            "missing_addresses": missing_address,
            "active_jobs": len(open_jobs),
            "verified_jobs": sum(1 for j in open_jobs if j.verification_status == "Verified Open"),
            "jobs_without_location": sum(1 for j in open_jobs if not j.city and not j.state),
            "states_and_uts_tracked": len(state_rows),
        },
        "states": state_rows,
    }


def _to_csv_bytes(headers: List[str], rows: List[List[Any]]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(headers)
    writer.writerows(rows)
    return buf.getvalue()


def generate_dataset_csv(db: Session, dataset: str) -> Tuple[str, str]:
    if dataset not in EXPORT_DATASETS:
        raise ValueError(f"Unknown dataset: {dataset}")
    filename = EXPORT_DATASETS[dataset]

    if dataset == "company_directory":
        companies = db.query(Company).filter(Company.deleted_at.is_(None)).order_by(Company.name).all()
        headers = [
            "company_id", "company_name", "legal_name", "cin", "dpiit_number",
            "website_url", "careers_url", "city", "state", "stage_classification",
            "operating_status", "verification_status", "job_availability", "source_url", "last_verified_at",
        ]
        rows = [
            [
                c.id, c.name, c.legal_name or "", c.cin or "", c.dpiit_number or "",
                c.website_url or "", c.careers_url or "", c.city or "", c.state or "",
                c.stage_classification or c.company_stage or "", c.operating_status,
                c.verification_status, c.job_availability, c.source_url or "",
                c.last_verified_at.isoformat() if c.last_verified_at else "",
            ]
            for c in companies
        ]
        return filename, _to_csv_bytes(headers, rows)

    if dataset == "company_offices":
        offices = db.query(CompanyOfficeLocation).all()
        headers = [
            "office_id", "company_id", "company_name", "office_type", "office_name",
            "locality", "city", "district", "state", "postal_code",
            "complete_address", "location_accuracy", "verification_status", "source_url",
        ]
        rows = [
            [
                o.id, o.company_id, o.company.name if o.company else "", o.office_type,
                o.office_name or "", o.locality or "", o.city or "", o.district or "",
                o.state or "", o.postal_code or "", o.complete_address or o.address or "",
                o.location_accuracy, o.verification_status, o.source_url or "",
            ]
            for o in offices
        ]
        return filename, _to_csv_bytes(headers, rows)

    if dataset == "company_gps":
        offices = db.query(CompanyOfficeLocation).filter(
            CompanyOfficeLocation.latitude.isnot(None),
            CompanyOfficeLocation.longitude.isnot(None),
        ).all()
        headers = [
            "office_id", "company_id", "company_name", "city", "state",
            "latitude", "longitude", "location_accuracy", "verification_status", "google_place_id",
        ]
        rows = [
            [
                o.id, o.company_id, o.company.name if o.company else "", o.city or "",
                o.state or "", o.latitude, o.longitude, o.location_accuracy,
                o.verification_status, o.google_place_id or "",
            ]
            for o in offices
        ]
        return filename, _to_csv_bytes(headers, rows)

    if dataset == "startup_jobs":
        jobs = db.query(Job).filter(Job.deleted_at.is_(None)).all()
        headers = [
            "job_id", "company_id", "company_name", "title", "role_category",
            "work_mode", "employment_type", "fresher_eligible", "city", "state",
            "status", "verification_status", "source_platform", "application_url", "last_verified_at",
        ]
        rows = [
            [
                j.id, j.company_id, j.company.name if j.company else "", j.title,
                j.role_category or "", j.work_mode or "", j.employment_type or "",
                j.fresher_eligible, j.city or "", j.state or "", j.status,
                j.verification_status, j.source_platform or "", j.application_url or "",
                j.last_verified_at.isoformat() if j.last_verified_at else "",
            ]
            for j in jobs
        ]
        return filename, _to_csv_bytes(headers, rows)

    report = build_pan_india_quality_report(db)
    if dataset == "state_coverage":
        headers = [
            "state", "code", "region_type", "dpiit_official_benchmark_june_2026",
            "companies_discovered", "verified_companies", "unverified_companies",
            "offices_collected", "exact_gps_offices", "active_jobs", "verified_jobs",
        ]
        rows = [[r[h] for h in headers] for r in report["states"]]
        return filename, _to_csv_bytes(headers, rows)

    # data_quality_report
    headers = ["metric", "value"]
    rows = [[k, v] for k, v in report["summary"].items()]
    return filename, _to_csv_bytes(headers, rows)


def write_all_pan_india_exports(db: Session, out_dir: str) -> Dict[str, str]:
    os.makedirs(out_dir, exist_ok=True)
    written: Dict[str, str] = {}
    for key in EXPORT_DATASETS:
        fname, content = generate_dataset_csv(db, key)
        path = os.path.join(out_dir, fname)
        with open(path, "w", encoding="utf-8", newline="") as f:
            f.write(content)
        written[fname] = path
    return written
