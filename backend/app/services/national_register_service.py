import csv
import io
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.company import Company
from app.models.national_register import NationalStartupRegister


VALID_PRECISIONS = {"street_level", "locality_level", "district_only", "unplaced"}
VALID_OPERATING_STATUSES = {"active", "inactive", "acquired", "closed", "verification_required"}


def normalize_domain(url: Optional[str]) -> Optional[str]:
    if not url:
        return None
    raw = url.strip().lower()
    if not raw:
        return None
    if not raw.startswith(("http://", "https://")):
        raw = f"https://{raw}"
    try:
        host = urlparse(raw).hostname or ""
        host = host.removeprefix("www.")
        return host or None
    except Exception:
        return None


def _clean_str(val: Any) -> Optional[str]:
    if val is None:
        return None
    s = str(val).strip()
    return s if s else None


def _parse_float(val: Any) -> Optional[float]:
    if val is None or val == "":
        return None
    try:
        return float(val)
    except (TypeError, ValueError):
        return None


def _normalize_precision(val: Optional[str], has_coords: bool) -> str:
    v = (val or "").strip().lower()
    if v in VALID_PRECISIONS:
        return v
    if v in {"exact_building", "verified_street"}:
        return "street_level"
    if v in {"approximate_locality"}:
        return "locality_level"
    if has_coords:
        return "district_only"
    return "unplaced"


def _find_matching_company(
    db: Session,
    cin: Optional[str],
    domain: Optional[str],
    company_name: str,
) -> Optional[Company]:
    if cin:
        match = db.query(Company).filter(func.upper(Company.cin) == cin.upper(), Company.deleted_at.is_(None)).first()
        if match:
            return match
    if domain:
        candidates = db.query(Company).filter(Company.website_url.isnot(None), Company.deleted_at.is_(None)).all()
        for c in candidates:
            if normalize_domain(c.website_url) == domain:
                return c
    return (
        db.query(Company)
        .filter(func.lower(Company.name) == company_name.lower(), Company.deleted_at.is_(None))
        .first()
    )


def ingest_register_records(
    db: Session,
    records: List[Dict[str, Any]],
    source_name: str = "licensed_register",
    snapshot_date: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Ingest records into `national_startup_register` with deduplication by:
    1) CIN, 2) normalized website domain, 3) (company_name, state).
    Automatically links matching verified `Company` records without overwriting verified fields.
    """
    created = 0
    updated = 0
    linked_to_verified = 0
    skipped = 0

    for rec in records:
        name = _clean_str(rec.get("company_name") or rec.get("name"))
        if not name:
            skipped += 1
            continue

        cin = _clean_str(rec.get("cin"))
        dpiit_number = _clean_str(rec.get("dpiit_number") or rec.get("recognition_number"))
        dpiit_recognized = bool(rec.get("dpiit_recognized") or dpiit_number)
        website_url = _clean_str(rec.get("website_url") or rec.get("website"))
        domain = normalize_domain(website_url)
        state = _clean_str(rec.get("state"))
        district = _clean_str(rec.get("district"))
        city = _clean_str(rec.get("city"))
        locality = _clean_str(rec.get("locality"))
        lat = _parse_float(rec.get("latitude"))
        lng = _parse_float(rec.get("longitude"))
        precision = _normalize_precision(_clean_str(rec.get("location_precision")), lat is not None and lng is not None)
        op_status = (_clean_str(rec.get("operating_status")) or "verification_required").lower()
        if op_status not in VALID_OPERATING_STATUSES:
            op_status = "verification_required"

        existing: Optional[NationalStartupRegister] = None
        if cin:
            existing = db.query(NationalStartupRegister).filter(func.upper(NationalStartupRegister.cin) == cin.upper()).first()
        if not existing and domain:
            existing = db.query(NationalStartupRegister).filter(NationalStartupRegister.normalized_domain == domain).first()
        if not existing:
            q = db.query(NationalStartupRegister).filter(func.lower(NationalStartupRegister.company_name) == name.lower())
            if state:
                q = q.filter(func.lower(NationalStartupRegister.state) == state.lower())
            existing = q.first()

        matched_company = _find_matching_company(db, cin, domain, name)
        if matched_company:
            linked_to_verified += 1
            if cin and not matched_company.cin:
                matched_company.cin = cin
            if dpiit_number and not matched_company.dpiit_number:
                matched_company.dpiit_number = dpiit_number
            if dpiit_recognized and matched_company.dpiit_recognition_status == "NOT_VERIFIED":
                matched_company.dpiit_recognition_status = "RECOGNIZED"
            legal_name = _clean_str(rec.get("legal_name"))
            if legal_name and not matched_company.legal_name:
                matched_company.legal_name = legal_name

        if existing:
            existing.legal_name = _clean_str(rec.get("legal_name")) or existing.legal_name
            existing.cin = cin or existing.cin
            existing.dpiit_number = dpiit_number or existing.dpiit_number
            existing.dpiit_recognized = existing.dpiit_recognized or dpiit_recognized
            existing.website_url = website_url or existing.website_url
            existing.normalized_domain = domain or existing.normalized_domain
            existing.description = _clean_str(rec.get("description")) or existing.description
            existing.industry = _clean_str(rec.get("industry")) or existing.industry
            existing.stage_classification = _clean_str(rec.get("stage_classification")) or existing.stage_classification
            existing.operating_status = op_status if existing.operating_status == "verification_required" else existing.operating_status
            existing.state = state or existing.state
            existing.district = district or existing.district
            existing.city = city or existing.city
            existing.locality = locality or existing.locality
            if precision in {"street_level", "locality_level"} and lat is not None and lng is not None:
                existing.location_precision = precision
                existing.latitude = lat
                existing.longitude = lng
            if matched_company:
                existing.promoted_company_id = matched_company.id
                existing.verification_status = "matched"
            updated += 1
        else:
            row = NationalStartupRegister(
                company_name=name,
                legal_name=_clean_str(rec.get("legal_name")),
                cin=cin,
                dpiit_number=dpiit_number,
                dpiit_recognized=dpiit_recognized,
                website_url=website_url,
                normalized_domain=domain,
                description=_clean_str(rec.get("description")),
                industry=_clean_str(rec.get("industry")),
                stage_classification=_clean_str(rec.get("stage_classification")),
                operating_status=op_status,
                state=state,
                district=district,
                city=city,
                locality=locality,
                location_precision=precision,
                latitude=lat,
                longitude=lng,
                source_name=_clean_str(rec.get("source_name")) or source_name,
                source_record_id=_clean_str(rec.get("source_record_id")),
                source_url=_clean_str(rec.get("source_url")),
                source_snapshot_date=_clean_str(rec.get("source_snapshot_date")) or snapshot_date,
                promoted_company_id=matched_company.id if matched_company else None,
                verification_status="matched" if matched_company else "unverified",
            )
            db.add(row)
            created += 1

    db.commit()
    return {
        "created": created,
        "updated": updated,
        "linked_to_verified": linked_to_verified,
        "skipped": skipped,
        "total_processed": created + updated,
    }


def parse_register_csv(csv_text: str) -> List[Dict[str, Any]]:
    reader = csv.DictReader(io.StringIO(csv_text))
    return [dict(row) for row in reader]


def get_register_summary(db: Session) -> Dict[str, Any]:
    total = db.query(NationalStartupRegister).count()
    dpiit_count = db.query(NationalStartupRegister).filter(NationalStartupRegister.dpiit_recognized.is_(True)).count()
    matched_count = db.query(NationalStartupRegister).filter(NationalStartupRegister.promoted_company_id.isnot(None)).count()
    precision_rows = (
        db.query(NationalStartupRegister.location_precision, func.count(NationalStartupRegister.id))
        .group_by(NationalStartupRegister.location_precision)
        .all()
    )
    source_rows = (
        db.query(NationalStartupRegister.source_name, func.count(NationalStartupRegister.id))
        .group_by(NationalStartupRegister.source_name)
        .all()
    )
    districts_count = (
        db.query(func.count(func.distinct(NationalStartupRegister.district)))
        .filter(NationalStartupRegister.district.isnot(None))
        .scalar()
        or 0
    )
    return {
        "total_register_records": total,
        "dpiit_recognized_records": dpiit_count,
        "linked_to_verified_directory": matched_count,
        "districts_represented": districts_count,
        "location_precision_breakdown": {p or "unplaced": cnt for p, cnt in precision_rows},
        "source_breakdown": {s: cnt for s, cnt in source_rows},
    }
