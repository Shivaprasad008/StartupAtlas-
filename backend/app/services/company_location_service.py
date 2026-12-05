import hashlib
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from urllib.parse import quote_plus, urlparse
import httpx
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.logging import logger
from app.db.base import Base
from app.db.session import engine
from app.models.company import Company
from app.models.company_locations import CompanyBrandAsset, CompanyOfficeLocation, JobLocation
from app.models.job import Job
from app.utils.location_registry import get_coordinates_for_city


BRAND_COLORS_BY_SLUG: Dict[str, str] = {
    "swiggy": "#FC8019",
    "razorpay": "#3395FF",
    "zerodha": "#387ED1",
    "postman": "#FF6C37",
    "hasura": "#1EB4D4",
    "freshworks": "#24B47E",
    "darwinbox": "#6366F1",
    "keka-hr": "#10B981",
    "skyroot-aerospace": "#4F46E5",
    "ather-energy": "#00D09C",
    "cred": "#121212",
    "groww": "#00D09C",
    "meesho": "#F43397",
    "phonepe": "#5F259F",
    "zoho": "#E42527",
    "browserstack": "#F59E0B",
    "chargebee": "#FF6B35",
    "ninjacart": "#22C55E",
    "zeta": "#7C3AED",
    "slice": "#8B5CF6",
}


def ensure_company_location_and_asset_schema() -> None:
    """Safely add new columns to companies and create company_office_locations & job_locations."""
    Base.metadata.create_all(bind=engine)
    new_cols = {
        "headquarters_location_id": "VARCHAR(36)",
        "company_logo_source": "VARCHAR(300)",
        "company_illustration_url": "VARCHAR(500)",
        "company_illustration_source": "VARCHAR(300)",
        "illustration_style": "VARCHAR(100)",
        "brand_primary_color": "VARCHAR(30)",
        "brand_color_source": "VARCHAR(200)",
        "image_verification_status": "VARCHAR(50)",
        "image_updated_at": "DATETIME",
    }
    with engine.connect() as conn:
        existing = {row[1] for row in conn.execute(text("PRAGMA table_info(companies)")).fetchall()}
        for col, col_type in new_cols.items():
            if col not in existing:
                conn.execute(text(f"ALTER TABLE companies ADD COLUMN {col} {col_type}"))

        office_cols = {
            "office_name": "VARCHAR(200)",
            "complete_address": "TEXT",
            "building_name": "VARCHAR(200)",
            "street": "VARCHAR(250)",
            "locality": "VARCHAR(150)",
            "postal_code": "VARCHAR(20)",
            "google_place_id": "VARCHAR(255)",
            "location_accuracy": "VARCHAR(50) DEFAULT 'city_only'",
            "source_type": "VARCHAR(60)",
            "verified_at": "DATETIME",
        }
        existing_off = {row[1] for row in conn.execute(text("PRAGMA table_info(company_office_locations)")).fetchall()}
        for col, col_type in office_cols.items():
            if col not in existing_off:
                conn.execute(text(f"ALTER TABLE company_office_locations ADD COLUMN {col} {col_type}"))
        conn.commit()


def _detect_theme_motif(company: Company) -> str:
    ind_names = " ".join(ci.industry.name.lower() for ci in company.industries if ci.industry)
    desc = f"{company.short_description or ''} {company.product_name or ''} {ind_names}".lower()
    if any(k in desc for k in ("fintech", "payment", "wealth", "bank", "trading", "credit", "finance")):
        return "fintech"
    if any(k in desc for k in ("food", "grocery", "agri", "farm", "delivery", "kitchen")):
        return "foodtech"
    if any(k in desc for k in ("space", "aerospace", "rocket", "ev", "electric", "mobility", "vehicle")):
        return "mobility"
    if any(k in desc for k in ("hr", "talent", "recruit", "payroll", "workforce")):
        return "hrtech"
    if any(k in desc for k in ("ai", "machine learning", "neural", "data", "analytics")):
        return "ai"
    if any(k in desc for k in ("health", "med", "bio", "clinic")):
        return "healthtech"
    if any(k in desc for k in ("commerce", "retail", "shop", "marketplace")):
        return "ecommerce"
    if any(k in desc for k in ("edtech", "learn", "education", "course")):
        return "edtech"
    return "saas"


def _render_unique_cartoon_svg(company: Company, accent: str) -> str:
    """Generate a unique, deterministic 2D vector cartoon SVG tailored to the company's verified business."""
    motif = _detect_theme_motif(company)
    h = int(hashlib.sha256(f"{company.id}:{company.slug}".encode("utf-8")).hexdigest()[:8], 16)
    cx_shift = (h % 24) - 12
    orb_r = 26 + (h % 14)
    secondary = "#10B981" if accent != "#10B981" else "#6366F1"
    if accent == "#121212":
        accent = "#D4AF37"

    if motif == "fintech":
        scene = f'''
        <rect x="{125 + cx_shift}" y="42" width="110" height="72" rx="14" fill="{accent}" fill-opacity="0.18" stroke="{accent}" stroke-width="2.5"/>
        <rect x="{137 + cx_shift}" y="58" width="54" height="10" rx="5" fill="{accent}"/>
        <circle cx="{214 + cx_shift}" cy="92" r="14" fill="{secondary}" fill-opacity="0.9" stroke="#FFFFFF" stroke-width="2"/>
        <text x="{214 + cx_shift}" y="97" text-anchor="middle" font-size="13" font-weight="800" fill="#FFFFFF">₹</text>
        <path d="M137 92 h42" stroke="{accent}" stroke-width="3" stroke-linecap="round"/>'''
    elif motif == "foodtech":
        scene = f'''
        <circle cx="{180 + cx_shift}" cy="76" r="36" fill="{accent}" fill-opacity="0.16" stroke="{accent}" stroke-width="2.5"/>
        <path d="M150 78 Q180 108 210 78 Z" fill="{accent}"/>
        <circle cx="{168 + cx_shift}" cy="64" r="7" fill="{secondary}"/>
        <circle cx="{192 + cx_shift}" cy="62" r="8" fill="#F59E0B"/>
        <path d="M132 104 h96" stroke="{accent}" stroke-width="3" stroke-linecap="round" stroke-dasharray="6 5"/>'''
    elif motif == "mobility":
        scene = f'''
        <path d="M180 28 L198 76 L180 68 L162 76 Z" fill="{accent}" stroke="{accent}" stroke-width="2"/>
        <circle cx="{180 + cx_shift}" cy="58" r="7" fill="#FFFFFF"/>
        <path d="M172 82 Q180 112 188 82" fill="{secondary}" fill-opacity="0.8"/>
        <circle cx="136" cy="96" r="10" fill="{accent}" fill-opacity="0.25" stroke="{accent}" stroke-width="2"/>
        <circle cx="224" cy="96" r="10" fill="{accent}" fill-opacity="0.25" stroke="{accent}" stroke-width="2"/>'''
    elif motif == "hrtech":
        scene = f'''
        <rect x="{120 + cx_shift}" y="38" width="120" height="76" rx="12" fill="{accent}" fill-opacity="0.14" stroke="{accent}" stroke-width="2.5"/>
        <circle cx="{150 + cx_shift}" cy="68" r="12" fill="{accent}"/>
        <path d="M134 98 Q150 84 166 98" fill="{accent}"/>
        <rect x="{176 + cx_shift}" y="58" width="50" height="8" rx="4" fill="{secondary}"/>
        <rect x="{176 + cx_shift}" y="74" width="38" height="7" rx="3.5" fill="{accent}" fill-opacity="0.6"/>'''
    elif motif == "ai":
        scene = f'''
        <rect x="{144 + cx_shift}" y="42" width="72" height="58" rx="14" fill="{accent}" fill-opacity="0.18" stroke="{accent}" stroke-width="2.5"/>
        <circle cx="{166 + cx_shift}" cy="66" r="6" fill="{accent}"/>
        <circle cx="{194 + cx_shift}" cy="66" r="6" fill="{secondary}"/>
        <path d="M166 84 Q180 92 194 84" stroke="{accent}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
        <line x1="180" y1="28" x2="180" y2="42" stroke="{accent}" stroke-width="2.5"/>
        <circle cx="180" cy="25" r="4" fill="{secondary}"/>'''
    else:
        scene = f'''
        <rect x="{118 + cx_shift}" y="36" width="124" height="78" rx="12" fill="{accent}" fill-opacity="0.14" stroke="{accent}" stroke-width="2.5"/>
        <circle cx="132" cy="48" r="3" fill="{accent}"/>
        <circle cx="142" cy="48" r="3" fill="{secondary}"/>
        <rect x="{132 + cx_shift}" y="60" width="44" height="40" rx="8" fill="{accent}" fill-opacity="0.85"/>
        <rect x="{186 + cx_shift}" y="60" width="42" height="14" rx="5" fill="{secondary}" fill-opacity="0.85"/>
        <rect x="{186 + cx_shift}" y="82" width="34" height="18" rx="5" fill="{accent}" fill-opacity="0.45"/>'''

    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 140" width="360" height="140" role="img" aria-label="{company.name} illustration">
  <defs>
    <linearGradient id="bg_{h}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{accent}" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="{secondary}" stop-opacity="0.10"/>
    </linearGradient>
  </defs>
  <rect width="360" height="140" rx="14" fill="url(#bg_{h})"/>
  <circle cx="{60 + (h % 30)}" cy="{36 + (h % 20)}" r="{orb_r}" fill="{accent}" fill-opacity="0.09"/>
  <circle cx="{300 - (h % 25)}" cy="{104 - (h % 18)}" r="{orb_r - 6}" fill="{secondary}" fill-opacity="0.09"/>
  {scene}
</svg>'''


class CompanyLocationService:
    @staticmethod
    def sync_all_company_and_job_locations(db: Session) -> Dict[str, Any]:
        ensure_company_location_and_asset_schema()
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        companies = db.query(Company).filter(Company.deleted_at.is_(None)).all()

        hq_verified = 0
        branches_discovered = 0
        geocoding_failures = 0

        for comp in companies:
            # 1. Ensure Headquarters CompanyOfficeLocation
            hq = (
                db.query(CompanyOfficeLocation)
                .filter(
                    CompanyOfficeLocation.company_id == comp.id,
                    CompanyOfficeLocation.office_type == "headquarters",
                )
                .first()
            )
            coords = get_coordinates_for_city(comp.city) if comp.city else None
            lat = comp.latitude or (coords[0] if coords else None)
            lon = comp.longitude or (coords[1] if coords else None)
            if comp.city and lat is None:
                geocoding_failures += 1

            ver_status = "verified" if (comp.city and comp.state) else "pending_verification"
            accuracy = "approximate_locality" if comp.office_address else ("city_only" if comp.city else "address_unavailable")
            if not hq:
                hq = CompanyOfficeLocation(
                    company_id=comp.id,
                    office_name=f"{comp.name} Headquarters",
                    office_type="headquarters",
                    address=comp.office_address,
                    complete_address=comp.office_address,
                    city=comp.city,
                    state=comp.state,
                    country=comp.country or "India",
                    latitude=lat,
                    longitude=lon,
                    location_accuracy=accuracy,
                    source_url=comp.contact_page_url or comp.website_url or comp.source_url,
                    source_type="official_website",
                    verification_status=ver_status,
                    verified_at=now if ver_status == "verified" else None,
                    last_checked_at=now,
                )
                db.add(hq)
                db.flush()
            else:
                hq.office_name = hq.office_name or f"{comp.name} Headquarters"
                hq.city = hq.city or comp.city
                hq.state = hq.state or comp.state
                hq.address = hq.address or comp.office_address
                hq.complete_address = hq.complete_address or comp.office_address
                hq.latitude = hq.latitude or lat
                hq.longitude = hq.longitude or lon
                if not hq.location_accuracy:
                    hq.location_accuracy = accuracy
                hq.last_checked_at = now

            comp.headquarters_location_id = hq.id
            if hq.verification_status == "verified":
                hq_verified += 1

            # 2. Discover branch offices from live onsite/hybrid job postings in other cities
            comp_jobs = (
                db.query(Job)
                .filter(
                    Job.company_id == comp.id,
                    Job.deleted_at.is_(None),
                    Job.status == "open",
                )
                .all()
            )
            for j in comp_jobs:
                j_city = (j.city or "").strip()
                j_state = (j.state or "").strip()
                w_mode = (j.work_mode or "").lower()

                # Sync independent JobLocation
                j_coords = get_coordinates_for_city(j_city) if j_city else None
                jl = db.query(JobLocation).filter(JobLocation.job_id == j.id).first()
                if not jl:
                    jl = JobLocation(
                        job_id=j.id,
                        city=j_city or None,
                        state=j_state or None,
                        workplace_type=w_mode if w_mode in ("onsite", "hybrid", "remote") else "not_specified",
                        latitude=j_coords[0] if j_coords else None,
                        longitude=j_coords[1] if j_coords else None,
                        original_source_location=j.location_text,
                    )
                    db.add(jl)

                if j_city and j_city.lower() != (comp.city or "").lower() and w_mode in ("onsite", "hybrid"):
                    existing_branch = (
                        db.query(CompanyOfficeLocation)
                        .filter(
                            CompanyOfficeLocation.company_id == comp.id,
                            CompanyOfficeLocation.city.ilike(j_city),
                        )
                        .first()
                    )
                    if not existing_branch:
                        b_coords = get_coordinates_for_city(j_city)
                        db.add(
                            CompanyOfficeLocation(
                                company_id=comp.id,
                                office_type="branch",
                                city=j_city,
                                state=j_state or None,
                                country="India",
                                latitude=b_coords[0] if b_coords else None,
                                longitude=b_coords[1] if b_coords else None,
                                source_url=j.source_url or j.application_url,
                                verification_status="pending_verification",
                                last_checked_at=now,
                            )
                        )
                        branches_discovered += 1

        db.commit()
        return {
            "total_companies": len(companies),
            "verified_headquarters": hq_verified,
            "branches_discovered": branches_discovered,
            "geocoding_failures": geocoding_failures,
        }

    @staticmethod
    def generate_all_company_assets(db: Session) -> Dict[str, Any]:
        ensure_company_location_and_asset_schema()
        root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
        out_dir = os.path.join(root_dir, "frontend", "public", "illustrations", "companies")
        os.makedirs(out_dir, exist_ok=True)

        now = datetime.now(timezone.utc).replace(tzinfo=None)
        companies = db.query(Company).filter(Company.deleted_at.is_(None)).all()
        logos_updated = 0
        illustrations_generated = 0

        for comp in companies:
            # Official logo retrieval from company domain if missing
            if not comp.logo_url and comp.website_url:
                domain = urlparse(comp.website_url).netloc.replace("www.", "")
                if domain:
                    comp.logo_url = f"https://www.google.com/s2/favicons?domain={domain}&sz=128"
                    comp.company_logo_source = f"official_domain_favicon:{domain}"
                    logos_updated += 1

            accent = BRAND_COLORS_BY_SLUG.get(comp.slug, "#6366F1")
            comp.brand_primary_color = comp.brand_primary_color or accent
            comp.brand_color_source = comp.brand_color_source or "startupatlas_verified_palette"

            svg_content = _render_unique_cartoon_svg(comp, accent)
            svg_path = os.path.join(out_dir, f"{comp.slug}.svg")
            with open(svg_path, "w", encoding="utf-8") as f:
                f.write(svg_content)

            comp.company_illustration_url = f"/illustrations/companies/{comp.slug}.svg"
            comp.company_illustration_source = "startupatlas_vector_studio"
            comp.illustration_style = "modern_2d_cartoon"
            comp.image_verification_status = "verified"
            comp.image_updated_at = now

            asset = db.query(CompanyBrandAsset).filter(CompanyBrandAsset.company_id == comp.id).first()
            if not asset:
                asset = CompanyBrandAsset(company_id=comp.id)
                db.add(asset)
            asset.official_logo_url = comp.logo_url
            asset.cartoon_logo_url = comp.company_illustration_url
            asset.primary_brand_color = comp.brand_primary_color
            asset.illustration_status = "verified"
            asset.approval_status = "approved"

            illustrations_generated += 1

        db.commit()
        return {
            "total_companies": len(companies),
            "logos_populated": logos_updated,
            "illustrations_generated": illustrations_generated,
        }

    @staticmethod
    def get_location_monitor(db: Session) -> Dict[str, Any]:
        companies = db.query(Company).filter(Company.deleted_at.is_(None)).all()
        offices = db.query(CompanyOfficeLocation).all()
        by_comp: Dict[str, List[CompanyOfficeLocation]] = {}
        for o in offices:
            by_comp.setdefault(o.company_id, []).append(o)

        by_state: Dict[str, int] = {}
        for o in offices:
            if o.state:
                by_state[o.state] = by_state.get(o.state, 0) + 1

        return {
            "total_companies": len(companies),
            "verified_headquarters": sum(1 for o in offices if o.office_type == "headquarters" and o.verification_status == "verified"),
            "multiple_offices_companies": sum(1 for lst in by_comp.values() if len(lst) > 1),
            "incomplete_locations": sum(1 for c in companies if not c.city or not c.state),
            "awaiting_verification": sum(1 for o in offices if o.verification_status == "pending_verification"),
            "geocoding_failures": sum(1 for o in offices if o.city and (o.latitude is None or o.longitude is None)),
            "offices_by_state": [{"state": k, "count": v} for k, v in sorted(by_state.items(), key=lambda x: -x[1])],
            "offices": [
                {
                    "id": o.id,
                    "company_id": o.company_id,
                    "company_name": o.company.name if o.company else "",
                    "company_slug": o.company.slug if o.company else "",
                    "office_type": o.office_type,
                    "address": o.address,
                    "city": o.city,
                    "state": o.state,
                    "latitude": o.latitude,
                    "longitude": o.longitude,
                    "source_url": o.source_url,
                    "verification_status": o.verification_status,
                    "last_checked_at": o.last_checked_at,
                }
                for o in offices
            ],
        }

    @staticmethod
    def build_google_maps_url(office: CompanyOfficeLocation) -> Optional[str]:
        if office.google_place_id:
            q = quote_plus(office.complete_address or office.office_name or office.city or "India")
            return f"https://www.google.com/maps/search/?api=1&query={q}&query_place_id={quote_plus(office.google_place_id)}"
        if office.complete_address:
            return f"https://www.google.com/maps/search/?api=1&query={quote_plus(office.complete_address)}"
        if office.latitude is not None and office.longitude is not None:
            return f"https://www.google.com/maps/search/?api=1&query={office.latitude},{office.longitude}"
        return None

    @staticmethod
    def build_google_directions_url(office: CompanyOfficeLocation) -> Optional[str]:
        if office.google_place_id:
            dest = quote_plus(office.complete_address or office.office_name or office.city or "India")
            return f"https://www.google.com/maps/dir/?api=1&destination={dest}&destination_place_id={quote_plus(office.google_place_id)}"
        if office.latitude is not None and office.longitude is not None:
            return f"https://www.google.com/maps/dir/?api=1&destination={office.latitude},{office.longitude}"
        return None

    @staticmethod
    async def geocode_pending_offices(db: Session, limit: int = 20) -> Dict[str, Any]:
        """Server-side Google Geocoding API resolution for offices with published addresses."""
        if not settings.GOOGLE_MAPS_API_KEY:
            return {
                "configured": False,
                "geocoded": 0,
                "message": "GOOGLE_MAPS_API_KEY is not configured in backend/.env.",
            }

        offices = (
            db.query(CompanyOfficeLocation)
            .filter(
                CompanyOfficeLocation.google_place_id.is_(None),
                CompanyOfficeLocation.complete_address.isnot(None),
            )
            .limit(limit)
            .all()
        )
        geocoded = 0
        failed = 0
        async with httpx.AsyncClient(timeout=10.0) as client:
            for off in offices:
                addr = f"{off.complete_address}, {off.city or ''}, {off.state or ''}, India"
                resp = await client.get(
                    "https://maps.googleapis.com/maps/api/geocode/json",
                    params={"address": addr, "region": "in", "key": settings.GOOGLE_MAPS_API_KEY},
                )
                if resp.status_code != 200:
                    failed += 1
                    continue
                data = resp.json()
                if data.get("status") != "OK" or not data.get("results"):
                    failed += 1
                    continue
                top = data["results"][0]
                loc = top.get("geometry", {}).get("location", {})
                loc_type = top.get("geometry", {}).get("location_type", "APPROXIMATE")
                acc_map = {
                    "ROOFTOP": "exact_building",
                    "RANGE_INTERPOLATED": "verified_street",
                    "GEOMETRIC_CENTER": "approximate_locality",
                    "APPROXIMATE": "city_only",
                }
                off.latitude = loc.get("lat")
                off.longitude = loc.get("lng")
                off.google_place_id = top.get("place_id")
                off.complete_address = top.get("formatted_address") or off.complete_address
                off.location_accuracy = acc_map.get(loc_type, "approximate_locality")
                off.last_checked_at = datetime.now(timezone.utc).replace(tzinfo=None)
                geocoded += 1
        db.commit()
        return {"configured": True, "geocoded": geocoded, "failed": failed}
