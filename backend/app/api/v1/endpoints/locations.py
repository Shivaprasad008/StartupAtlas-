from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from app.db.session import get_db
from app.models.company import Company
from app.models.company_locations import CompanyOfficeLocation
from app.models.job import Job
from app.models.location_coverage import StateSyncCoverage
from app.utils.location_registry import (
    INDIAN_STATES,
    INDIAN_UNION_TERRITORIES,
    ALL_INDIAN_REGIONS,
    CITY_COORDINATES,
    get_coordinates_for_city
)

router = APIRouter()

@router.get("", response_model=List[Dict[str, Any]])
def list_locations(db: Session = Depends(get_db)):
    """List cities with their company and job counts."""
    results = (
        db.query(
            Company.city,
            Company.state,
            func.count(Company.id).label("company_count")
        )
        .filter(Company.city != None, Company.deleted_at == None)
        .group_by(Company.city, Company.state)
        .order_by(func.count(Company.id).desc())
        .all()
    )

    locations = []
    for r in results:
        job_count = db.query(Job).filter(
            func.lower(Job.city) == func.lower(r.city),
            Job.status == "open"
        ).count()
        coords = get_coordinates_for_city(r.city)
        locations.append({
            "city": r.city,
            "state": r.state,
            "company_count": r.company_count,
            "job_count": job_count,
            "lat": coords[0] if coords else None,
            "lon": coords[1] if coords else None
        })

    return locations


@router.get("/company-offices", response_model=Dict[str, Any])
def get_company_offices_map(
    city: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    locality: Optional[str] = Query(None),
    industry: Optional[str] = Query(None),
    hiring_only: bool = Query(False),
    office_type: Optional[str] = Query(None),
    exact_pins_only: bool = Query(False),
    db: Session = Depends(get_db),
):
    """Return verified company headquarters & branch offices separately from job locations."""
    from app.services.company_location_service import CompanyLocationService
    from app.core.config import settings

    q = db.query(CompanyOfficeLocation)
    if city:
        q = q.filter(func.lower(CompanyOfficeLocation.city) == city.lower())
    if state:
        q = q.filter(func.lower(CompanyOfficeLocation.state) == state.lower())
    if locality:
        q = q.filter(func.lower(CompanyOfficeLocation.locality) == locality.lower())
    if office_type:
        q = q.filter(func.lower(CompanyOfficeLocation.office_type) == office_type.lower())

    offices = q.all()
    items = []
    states_set = set()
    cities_set = set()
    localities_set = set()
    for o in offices:
        comp = o.company
        primary_ind = comp.industries[0].industry.name if (comp and comp.industries and comp.industries[0].industry) else "Technology"
        if industry and industry.lower() not in primary_ind.lower():
            continue
        live_jobs = (
            db.query(Job)
            .filter(
                Job.company_id == o.company_id,
                Job.deleted_at.is_(None),
                Job.status == "open",
            )
            .count()
        )
        if hiring_only and live_jobs == 0:
            continue
        acc = o.location_accuracy or "city_only"
        is_exact_pin = acc in {"exact_building", "verified_street"}
        if exact_pins_only and not is_exact_pin:
            continue
        if o.state:
            states_set.add(o.state)
        if o.city:
            cities_set.add(o.city)
        if o.locality:
            localities_set.add(o.locality)
        items.append({
            "id": o.id,
            "company_id": o.company_id,
            "company_name": comp.name if comp else "",
            "company_slug": comp.slug if comp else "",
            "website_url": comp.website_url if comp else None,
            "careers_url": comp.careers_url if comp else None,
            "job_availability": comp.job_availability if comp else ("AVAILABLE" if live_jobs > 0 else "VERIFICATION REQUIRED"),
            "industry": primary_ind,
            "official_logo_url": comp.logo_url if comp else None,
            "cartoon_logo_url": comp.company_illustration_url if comp else None,
            "brand_primary_color": (comp.brand_primary_color if comp else None) or "#4F46E5",
            "office_name": o.office_name or f"{comp.name if comp else ''} {o.office_type.title()}",
            "office_type": o.office_type,
            "address": o.address,
            "complete_address": o.complete_address or o.address,
            "locality": o.locality,
            "district": o.district,
            "city": o.city,
            "state": o.state,
            "postal_code": o.postal_code,
            "google_place_id": o.google_place_id,
            "latitude": o.latitude,
            "longitude": o.longitude,
            "location_accuracy": acc,
            "is_exact_pin": is_exact_pin,
            "operating_status": comp.operating_status if comp else "active",
            "stage_classification": comp.stage_classification if comp else None,
            "source_url": o.source_url,
            "verification_status": o.verification_status,
            "live_jobs_count": live_jobs,
            "google_maps_url": CompanyLocationService.build_google_maps_url(o),
            "google_directions_url": CompanyLocationService.build_google_directions_url(o),
        })
    exact_pin_count = sum(1 for i in items if i["is_exact_pin"])
    return {
        "google_geocoding_configured": bool(settings.GOOGLE_MAPS_API_KEY),
        "total_offices": len(items),
        "exact_pin_count": exact_pin_count,
        "approximate_or_district_count": len(items) - exact_pin_count,
        "states_represented": sorted(states_set),
        "cities_represented": sorted(cities_set),
        "localities_represented": sorted(localities_set),
        "offices": items,
    }


@router.get("/localities", response_model=List[Dict[str, Any]])
def list_verified_localities(
    city: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Return verified startup localities grouped by city and state (only where locality is known)."""
    q = db.query(CompanyOfficeLocation).filter(
        CompanyOfficeLocation.locality.isnot(None),
        CompanyOfficeLocation.locality != "",
    )
    if city:
        q = q.filter(func.lower(CompanyOfficeLocation.city) == city.lower())
    if state:
        q = q.filter(func.lower(CompanyOfficeLocation.state) == state.lower())

    rows = q.all()
    grouped: Dict[str, Dict[str, Any]] = {}
    for o in rows:
        loc_name = (o.locality or "").strip()
        if not loc_name:
            continue
        key = f"{(o.city or '').lower()}::{loc_name.lower()}"
        if key not in grouped:
            grouped[key] = {
                "locality": loc_name,
                "city": o.city,
                "state": o.state,
                "company_ids": set(),
                "lat_sum": 0.0,
                "lon_sum": 0.0,
                "coord_count": 0,
                "live_jobs_count": 0,
            }
        entry = grouped[key]
        if o.company_id not in entry["company_ids"]:
            entry["company_ids"].add(o.company_id)
            entry["live_jobs_count"] += (
                db.query(Job)
                .filter(Job.company_id == o.company_id, Job.deleted_at.is_(None), Job.status == "open")
                .count()
            )
        if o.latitude and o.longitude:
            entry["lat_sum"] += o.latitude
            entry["lon_sum"] += o.longitude
            entry["coord_count"] += 1

    out = []
    for entry in grouped.values():
        cc = entry["coord_count"]
        out.append({
            "locality": entry["locality"],
            "city": entry["city"],
            "state": entry["state"],
            "company_count": len(entry["company_ids"]),
            "live_jobs_count": entry["live_jobs_count"],
            "latitude": (entry["lat_sum"] / cc) if cc > 0 else None,
            "longitude": (entry["lon_sum"] / cc) if cc > 0 else None,
        })
    out.sort(key=lambda x: (-x["company_count"], x["locality"]))
    return out


@router.get("/summary", response_model=Dict[str, Any])
def get_pan_india_summary(db: Session = Depends(get_db)):
    """
    Comprehensive Pan-India Geographic Intelligence:
    - Covers all 28 states and 8 union territories.
    - Aggregates verified live jobs, hiring startups, and active clusters.
    """
    # 1. Open verified/live Indian jobs only
    jobs = db.query(Job).filter(
        Job.status == "open",
        Job.deleted_at == None,
        Job.country == "India",
        Job.lifecycle_status.notin_(["expired", "stale", "source_unavailable"]),
        ~Job.verification_status.in_(["Closed", "Expired", "Link Error"]),
    ).all()

    coverage_rows = {
        r.state_name: r for r in db.query(StateSyncCoverage).all()
    }

    # 2. Latest verification
    latest_verification = db.query(func.max(Job.last_verified_at)).scalar()

    # 3. State-wise aggregations
    state_data: Dict[str, Dict[str, Any]] = {}
    for name, meta in ALL_INDIAN_REGIONS.items():
        cov = coverage_rows.get(name)
        sync_st = cov.sync_status if cov else "pending"
        state_data[name] = {
            "name": name,
            "code": meta["code"],
            "type": meta["type"],
            "capital": meta["capital"],
            "region": meta["region"],
            "lat": meta["lat"],
            "lon": meta["lon"],
            "live_job_count": 0,
            "fresher_job_count": 0,
            "office_job_count": 0,
            "company_ids": set(),
            "company_names": set(),
            "cities": {},
            "categories": {},
            "is_active": False,
            "sync_status": sync_st,
            "last_successful_sync": cov.last_successful_sync.isoformat() if (cov and cov.last_successful_sync) else None,
            "error_details": cov.error_details if cov else None,
        }

    city_data: Dict[str, Dict[str, Any]] = {}
    pan_india_jobs = 0

    for j in jobs:
        st = j.state
        ct = j.city

        if not ct and (st == "All India" or not st):
            pan_india_jobs += 1
            continue

        if st and st in state_data:
            s_entry = state_data[st]
            s_entry["live_job_count"] += 1
            if j.fresher_eligible:
                s_entry["fresher_job_count"] += 1
            if (j.work_mode or "").lower() in ("onsite", "work from office"):
                s_entry["office_job_count"] += 1
            if j.company_id:
                s_entry["company_ids"].add(j.company_id)
            if j.company and j.company.name:
                s_entry["company_names"].add(j.company.name)
            if j.role_category:
                s_entry["categories"][j.role_category] = s_entry["categories"].get(j.role_category, 0) + 1
            if ct:
                s_entry["cities"][ct] = s_entry["cities"].get(ct, 0) + 1

        if ct:
            if ct not in city_data:
                coords = get_coordinates_for_city(ct)
                city_data[ct] = {
                    "city": ct,
                    "state": st or "India",
                    "job_count": 0,
                    "company_names": set(),
                    "lat": coords[0] if coords else None,
                    "lon": coords[1] if coords else None
                }
            city_data[ct]["job_count"] += 1
            if j.company and j.company.name:
                city_data[ct]["company_names"].add(j.company.name)

    # Format states
    states_list = []
    for name, s in state_data.items():
        s["is_active"] = s["live_job_count"] > 0
        s["company_count"] = len(s["company_ids"])
        s["companies"] = list(s["company_names"])[:5]
        s["active_cities"] = [{"city": c, "job_count": cnt} for c, cnt in s["cities"].items()]
        s["top_categories"] = [
            {"category": k, "count": v}
            for k, v in sorted(s["categories"].items(), key=lambda x: -x[1])[:4]
        ]
        # Clean internal sets
        del s["company_ids"]
        del s["company_names"]
        del s["cities"]
        del s["categories"]
        states_list.append(s)

    # Format cities
    cities_list = []
    for ct, c in city_data.items():
        c["company_count"] = len(c["company_names"])
        c["companies"] = list(c["company_names"])[:4]
        del c["company_names"]
        cities_list.append(c)

    cities_list.sort(key=lambda x: -x["job_count"])

    active_states_count = sum(1 for s in states_list if s["is_active"])
    active_cities_count = len(cities_list)
    total_live = len(jobs)
    unique_companies = len({j.company_id for j in jobs if j.company_id})

    return {
        "summary": {
            "total_states_active": active_states_count,
            "total_cities_active": active_cities_count,
            "total_live_jobs": total_live,
            "total_companies_active": unique_companies,
            "pan_india_jobs_count": pan_india_jobs,
            "last_sync_time": str(latest_verification) if latest_verification else None
        },
        "states": states_list,
        "cities": cities_list
    }


@router.get("/state/{state_name}")
def get_state_detail(state_name: str, db: Session = Depends(get_db)):
    """Retrieve detailed verified openings and companies for a specific state."""
    canonical_state = None
    for name in ALL_INDIAN_REGIONS.keys():
        if name.lower() == state_name.lower():
            canonical_state = name
            break

    if not canonical_state:
        raise HTTPException(status_code=404, detail=f"State or Union Territory '{state_name}' not found")

    meta = ALL_INDIAN_REGIONS[canonical_state]
    jobs = db.query(Job).filter(
        func.lower(Job.state) == canonical_state.lower(),
        Job.status == "open",
        Job.deleted_at == None
    ).order_by(Job.posted_at.desc()).all()

    companies = db.query(Company).filter(
        func.lower(Company.state) == canonical_state.lower(),
        Company.deleted_at == None
    ).all()

    cities_breakdown = {}
    for j in jobs:
        if j.city:
            cities_breakdown[j.city] = cities_breakdown.get(j.city, 0) + 1

    return {
        "state": canonical_state,
        "code": meta["code"],
        "capital": meta["capital"],
        "region": meta["region"],
        "description": meta.get("description", ""),
        "total_live_jobs": len(jobs),
        "total_companies": len(companies),
        "cities": [{"city": c, "count": cnt} for c, cnt in cities_breakdown.items()],
        "jobs": [
            {
                "id": j.id,
                "title": j.title,
                "company_name": j.company.name if j.company else None,
                "city": j.city,
                "role_category": j.role_category,
                "work_mode": j.work_mode,
                "application_url": j.application_url
            }
            for j in jobs[:15]
        ]
    }


DPIIT_RECOGNISED_REFERENCE_JUNE_2026: Dict[str, int] = {
    "Maharashtra": 41440,
    "Karnataka": 24026,
    "Uttar Pradesh": 23678,
    "Delhi": 22336,
    "Gujarat": 21019,
    "Tamil Nadu": 15774,
    "Telangana": 13622,
    "Haryana": 12482,
    "Kerala": 9092,
    "Rajasthan": 8783,
    "Madhya Pradesh": 8194,
    "West Bengal": 7775,
}


@router.get("/states", response_model=List[Dict[str, Any]])
def list_all_states_coverage(db: Session = Depends(get_db)):
    """Return all 28 Indian states and 8 union territories with real DB counts separate from DPIIT reference counts."""
    out = []
    for region_name, meta in ALL_INDIAN_REGIONS.items():
        comp_q = db.query(Company).filter(
            func.lower(Company.state) == region_name.lower(),
            Company.deleted_at.is_(None),
        )
        total_companies = comp_q.count()
        verified_companies = comp_q.filter(Company.verification_status == "verified").count()

        job_q = db.query(Job).filter(
            func.lower(Job.state) == region_name.lower(),
            Job.status == "open",
            Job.deleted_at.is_(None),
        )
        active_jobs = job_q.count()
        internships = job_q.filter(func.lower(Job.employment_type).contains("intern")).count()

        out.append({
            "state": region_name,
            "code": meta["code"],
            "capital": meta["capital"],
            "region": meta["region"],
            "is_ut": meta.get("is_ut", False),
            "total_companies": total_companies,
            "verified_companies": verified_companies,
            "active_jobs": active_jobs,
            "internships": internships,
            "dpiit_recognised_reference": DPIIT_RECOGNISED_REFERENCE_JUNE_2026.get(region_name),
        })
    return out


@router.get("/map/markers", response_model=Dict[str, Any])
def get_viewport_map_markers(
    min_lat: Optional[float] = Query(None),
    max_lat: Optional[float] = Query(None),
    min_lon: Optional[float] = Query(None),
    max_lon: Optional[float] = Query(None),
    state: Optional[str] = Query(None),
    city: Optional[str] = Query(None),
    locality: Optional[str] = Query(None),
    industry: Optional[str] = Query(None),
    hiring_only: bool = Query(False),
    limit: int = Query(150, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """Return verified company office markers filtered by map viewport bounding box or hierarchy."""
    q = db.query(CompanyOfficeLocation).filter(
        CompanyOfficeLocation.latitude.isnot(None),
        CompanyOfficeLocation.longitude.isnot(None),
    )
    if min_lat is not None:
        q = q.filter(CompanyOfficeLocation.latitude >= min_lat)
    if max_lat is not None:
        q = q.filter(CompanyOfficeLocation.latitude <= max_lat)
    if min_lon is not None:
        q = q.filter(CompanyOfficeLocation.longitude >= min_lon)
    if max_lon is not None:
        q = q.filter(CompanyOfficeLocation.longitude <= max_lon)
    if state:
        q = q.filter(func.lower(CompanyOfficeLocation.state) == state.lower())
    if city:
        q = q.filter(func.lower(CompanyOfficeLocation.city) == city.lower())
    if locality:
        q = q.filter(func.lower(CompanyOfficeLocation.locality) == locality.lower())

    offices = q.limit(limit).all()
    markers = []
    for o in offices:
        comp = o.company
        primary_ind = comp.industries[0].industry.name if (comp and comp.industries and comp.industries[0].industry) else "Technology"
        if industry and industry.lower() not in primary_ind.lower():
            continue
        live_jobs = (
            db.query(Job)
            .filter(Job.company_id == o.company_id, Job.deleted_at.is_(None), Job.status == "open")
            .count()
        )
        if hiring_only and live_jobs == 0:
            continue
        markers.append({
            "id": o.id,
            "company_id": o.company_id,
            "company_name": comp.name if comp else "",
            "company_slug": comp.slug if comp else "",
            "logo_url": comp.logo_url if comp else None,
            "industry": primary_ind,
            "locality": o.locality,
            "city": o.city,
            "state": o.state,
            "address": o.complete_address or o.address,
            "latitude": o.latitude,
            "longitude": o.longitude,
            "location_accuracy": o.location_accuracy or "city_only",
            "live_jobs_count": live_jobs,
            "job_availability": comp.job_availability if comp else ("AVAILABLE" if live_jobs > 0 else "VERIFICATION REQUIRED"),
            "website_url": comp.website_url if comp else None,
            "careers_url": comp.careers_url if comp else None,
        })
    return {"total": len(markers), "markers": markers}


@router.get("/jobs/by-location", response_model=List[Dict[str, Any]])
def get_jobs_by_location(
    state: Optional[str] = Query(None),
    city: Optional[str] = Query(None),
    fresher_only: bool = Query(False),
    work_mode: Optional[str] = Query(None),
    employment_type: Optional[str] = Query(None),
    limit: int = Query(30, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Return active verified jobs filtered by state, city, fresher eligibility, work mode, or type."""
    q = db.query(Job).filter(Job.status == "open", Job.deleted_at.is_(None))
    if state:
        q = q.filter(func.lower(Job.state) == state.lower())
    if city:
        q = q.filter(func.lower(Job.city) == city.lower())
    if fresher_only:
        q = q.filter(Job.fresher_eligible == True)
    if work_mode:
        q = q.filter(func.lower(Job.work_mode) == work_mode.lower())
    if employment_type:
        q = q.filter(func.lower(Job.employment_type).contains(employment_type.lower()))

    jobs = q.order_by(Job.first_seen_at.desc()).limit(limit).all()
    return [
        {
            "id": j.id,
            "title": j.title,
            "company_name": j.company.name if j.company else None,
            "company_slug": j.company.slug if j.company else None,
            "city": j.city,
            "state": j.state,
            "work_mode": j.work_mode,
            "employment_type": j.employment_type,
            "fresher_eligible": j.fresher_eligible,
            "application_url": j.application_url,
            "last_verified_at": j.last_verified_at.isoformat() if j.last_verified_at else None,
        }
        for j in jobs
    ]


@router.get("/dpiit-benchmarks", response_model=Dict[str, Any])
def get_dpiit_state_benchmarks(db: Session = Depends(get_db)):
    """
    Return official DPIIT-recognised startup counts across all 36 States/UTs
    (June 2026 parliamentary annexure snapshot) alongside StartupAtlas verified
    companies, discovery register counts, and open verified jobs.
    """
    from app.models.national_register import NationalStartupRegister
    from app.utils.location_registry import DPIIT_BENCHMARK_SNAPSHOT_DATE, DPIIT_STATE_BENCHMARKS

    comp_rows = (
        db.query(Company.state, func.count(Company.id))
        .filter(Company.deleted_at.is_(None), Company.state.isnot(None))
        .group_by(Company.state)
        .all()
    )
    comp_map = {s.lower(): c for s, c in comp_rows if s}

    reg_rows = (
        db.query(NationalStartupRegister.state, func.count(NationalStartupRegister.id))
        .filter(NationalStartupRegister.state.isnot(None))
        .group_by(NationalStartupRegister.state)
        .all()
    )
    reg_map = {s.lower(): c for s, c in reg_rows if s}

    job_rows = (
        db.query(Job.state, func.count(Job.id))
        .filter(Job.deleted_at.is_(None), Job.status == "open", Job.state.isnot(None))
        .group_by(Job.state)
        .all()
    )
    job_map = {s.lower(): c for s, c in job_rows if s}

    regions = []
    for region_name, dpiit_count in DPIIT_STATE_BENCHMARKS.items():
        key = region_name.lower()
        meta = ALL_INDIAN_REGIONS.get(region_name, {})
        regions.append({
            "state": region_name,
            "code": meta.get("code", ""),
            "region_type": meta.get("type", "state"),
            "dpiit_recognised_count": dpiit_count,
            "startupatlas_verified_companies": comp_map.get(key, 0),
            "startupatlas_register_records": reg_map.get(key, 0),
            "open_verified_jobs": job_map.get(key, 0),
        })

    return {
        "snapshot_date": DPIIT_BENCHMARK_SNAPSHOT_DATE,
        "source": "Government of India DPIIT parliamentary annexure (30 June 2026)",
        "national_dpiit_total_june_2026": sum(DPIIT_STATE_BENCHMARKS.values()),
        "total_states_and_uts": len(regions),
        "regions": regions,
    }
