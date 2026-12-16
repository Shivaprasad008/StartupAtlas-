import glob
import os
import re
from typing import Any, Dict, List, Optional, cast
import openpyxl
from sqlalchemy import func

from app.db.session import SessionLocal
from app.models.company import Company, CompanyIndustry, Industry
from app.models.company_locations import CompanyOfficeLocation
from app.services.national_register_service import ingest_register_records, normalize_domain
from app.utils.location_registry import CANONICAL_CITY_MAP, get_coordinates_for_city, normalize_indian_city
from app.utils.validators import slugify

WORKBOOK_STATE_HINTS = {
    "Andhra_Pradesh_Startups.xlsx": "Andhra Pradesh",
    "Bengaluru_Startups.xlsx": "Karnataka",
    "Chennai_Startups.xlsx": "Tamil Nadu",
    "Delhi_NCR_Startups.xlsx": "Delhi",
    "Hyderabad_Startups.xlsx": "Telangana",
    "Kerala_Startups.xlsx": "Kerala",
}


def _clean(val: Any) -> Optional[str]:
    if val is None:
        return None
    s = str(val).strip()
    if not s or s.lower() in {"nan", "none", "-", "n/a", "not listed", "unknown"}:
        return None
    return s


def _normalize_url(val: Optional[str]) -> Optional[str]:
    if not val:
        return None
    v = val.strip()
    if not v or " " in v:
        return None
    if not v.startswith(("http://", "https://")):
        v = f"https://{v}"
    return v


def _parse_year(val: Any) -> Optional[int]:
    if val is None:
        return None
    m = re.search(r"(19\d{2}|20[0-2]\d)", str(val))
    return int(m.group(1)) if m else None


def _infer_state(city: Optional[str], workbook_name: str) -> Optional[str]:
    if city:
        canonical = normalize_indian_city(city)
        if canonical and canonical in CANONICAL_CITY_MAP:
            return CANONICAL_CITY_MAP[canonical]
    return WORKBOOK_STATE_HINTS.get(workbook_name)


def load_excel_records(downloads_dir: str) -> List[Dict[str, Any]]:
    records: List[Dict[str, Any]] = []
    files = sorted(glob.glob(os.path.join(downloads_dir, "*Startups*.xlsx")))
    for fpath in files:
        fname = os.path.basename(fpath)
        if fname == "India_Startups_By_State.xlsx":
            continue
        wb = openpyxl.load_workbook(fpath, read_only=True, data_only=True)
        sheet_name = wb.sheetnames[0]
        ws = wb[sheet_name]
        if not hasattr(ws, "iter_rows"):
            continue
        rows = list(cast(Any, ws).iter_rows(values_only=True))
        if not rows:
            continue
        headers = [str(h).strip() if h is not None else "" for h in rows[0]]
        for row in rows[1:]:
            if not row or all(v is None for v in row):
                continue
            row_dict = {headers[i]: row[i] for i in range(min(len(headers), len(row))) if headers[i]}
            name = _clean(row_dict.get("Company"))
            if not name or name.lower() in {"total", "company"}:
                continue
            raw_city = _clean(row_dict.get("City") or row_dict.get("Sub-location"))
            if raw_city and ("(verify" in raw_city.lower() or "kerala-linked" in raw_city.lower()):
                raw_city = None
            city = normalize_indian_city(raw_city) if raw_city else None
            city = city or raw_city
            state = _infer_state(city, fname)
            if city and state and city.lower() == state.lower():
                city = None
            website = _normalize_url(_clean(row_dict.get("Website")))
            sector = _clean(row_dict.get("Sector")) or "Technology"
            stage = _clean(
                row_dict.get("Stage / Type (approx.)")
                or row_dict.get("Last funding stage")
                or row_dict.get("Funding / stage (as stated)")
            )
            founders = _clean(row_dict.get("Founders"))
            founded = _parse_year(row_dict.get("Founded"))
            employees = _clean(row_dict.get("Employees (approx.)"))
            source = _clean(row_dict.get("Source"))

            records.append({
                "company_name": name,
                "city": city,
                "state": state,
                "website_url": website,
                "industry": sector.split("/")[0].split(",")[0].strip()[:80],
                "stage_classification": stage[:60] if stage else None,
                "founders": founders[:480] if founders else None,
                "founded_year": founded,
                "employee_range": employees[:50] if employees else None,
                "source_workbook": fname,
                "source_url": source if (source and source.startswith("http")) else None,
            })
    return records


def import_workbooks(downloads_dir: Optional[str] = None) -> Dict[str, Any]:
    downloads_dir = downloads_dir or os.path.join(os.path.expanduser("~"), "Downloads")
    raw_records = load_excel_records(downloads_dir)

    # Deduplicate by normalized company name
    merged: Dict[str, Dict[str, Any]] = {}
    for rec in raw_records:
        key = re.sub(r"\s+", " ", rec["company_name"].strip().lower())
        if key not in merged:
            merged[key] = dict(rec)
            merged[key]["workbooks"] = [rec["source_workbook"]]
        else:
            existing = merged[key]
            for fld in ("city", "state", "website_url", "stage_classification", "founders", "founded_year", "employee_range", "source_url"):
                if not existing.get(fld) and rec.get(fld):
                    existing[fld] = rec[fld]
            if rec["source_workbook"] not in existing["workbooks"]:
                existing["workbooks"].append(rec["source_workbook"])

    db = SessionLocal()
    created_companies = 0
    updated_companies = 0
    offices_added = 0
    try:
        for rec in merged.values():
            name = rec["company_name"]
            domain = normalize_domain(rec.get("website_url"))
            comp = db.query(Company).filter(func.lower(Company.name) == name.lower(), Company.deleted_at.is_(None)).first()
            if not comp and domain:
                for cand in db.query(Company).filter(Company.website_url.isnot(None), Company.deleted_at.is_(None)).all():
                    if normalize_domain(cand.website_url) == domain:
                        comp = cand
                        break

            if not comp:
                base_slug = slugify(name)
                slug = base_slug
                idx = 1
                while db.query(Company).filter(Company.slug == slug).first():
                    slug = f"{base_slug}-{idx}"
                    idx += 1
                comp = Company(
                    slug=slug,
                    name=name,
                    website_url=rec.get("website_url"),
                    city=rec.get("city"),
                    state=rec.get("state"),
                    country="India",
                    founders=rec.get("founders"),
                    founded_year=rec.get("founded_year"),
                    employee_range=rec.get("employee_range"),
                    company_stage=rec.get("stage_classification"),
                    stage_classification=rec.get("stage_classification"),
                    operating_status="verification_required",
                    verification_status="unverified",
                    source_evidence=f"Excel research workbooks: {', '.join(rec['workbooks'])}",
                    source_url=rec.get("source_url"),
                )
                db.add(comp)
                db.flush()
                created_companies += 1
            else:
                comp.website_url = comp.website_url or rec.get("website_url")
                comp.city = comp.city or rec.get("city")
                comp.state = comp.state or rec.get("state")
                comp.founders = comp.founders or rec.get("founders")
                comp.founded_year = comp.founded_year or rec.get("founded_year")
                comp.employee_range = comp.employee_range or rec.get("employee_range")
                comp.stage_classification = comp.stage_classification or rec.get("stage_classification")
                if not comp.source_evidence:
                    comp.source_evidence = f"Excel research workbooks: {', '.join(rec['workbooks'])}"
                updated_companies += 1

            ind_name = rec.get("industry") or "Technology"
            ind = db.query(Industry).filter(func.lower(Industry.name) == ind_name.lower()).first()
            if not ind:
                ind = Industry(name=ind_name, slug=slugify(ind_name))
                db.add(ind)
                db.flush()
            has_ind = (
                db.query(CompanyIndustry)
                .filter(CompanyIndustry.company_id == comp.id, CompanyIndustry.industry_id == ind.id)
                .first()
            )
            if not has_ind:
                db.add(CompanyIndustry(company_id=comp.id, industry_id=ind.id, is_primary=True))

            if rec.get("city") and not db.query(CompanyOfficeLocation).filter(CompanyOfficeLocation.company_id == comp.id).first():
                coords = get_coordinates_for_city(rec["city"])
                db.add(
                    CompanyOfficeLocation(
                        company_id=comp.id,
                        office_name=f"{comp.name} ({rec['city']})",
                        office_type="headquarters",
                        city=rec["city"],
                        state=rec.get("state"),
                        latitude=coords[0] if coords else None,
                        longitude=coords[1] if coords else None,
                        location_accuracy="city_only",
                        source_type="excel_research",
                        verification_status="pending_verification",
                    )
                )
                offices_added += 1

        db.commit()

        reg_records = [
            {
                "company_name": r["company_name"],
                "website_url": r.get("website_url"),
                "industry": r.get("industry"),
                "stage_classification": r.get("stage_classification"),
                "state": r.get("state"),
                "city": r.get("city"),
                "location_precision": "district_only" if r.get("city") else "unplaced",
                "operating_status": "verification_required",
                "source_name": "excel_research_workbooks",
            }
            for r in merged.values()
        ]
        reg_summary = ingest_register_records(db, reg_records, source_name="excel_research_workbooks", snapshot_date="2026-12-03")
        return {
            "raw_excel_rows": len(raw_records),
            "deduplicated_companies": len(merged),
            "created_companies": created_companies,
            "updated_companies": updated_companies,
            "city_only_locations_added": offices_added,
            "register_sync": reg_summary,
        }
    finally:
        db.close()


if __name__ == "__main__":
    print(import_workbooks())
