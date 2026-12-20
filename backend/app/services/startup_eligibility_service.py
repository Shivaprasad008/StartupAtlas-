import re
from typing import Optional, Tuple
from urllib.parse import urlparse
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.company import Company

ELIGIBLE_STARTUP_STATUSES = {
    "verified",
    "dpiit_recognized",
    "state_gov_recognized",
    "incubator_backed",
    "verified_official_startup",
}

EXCLUDED_COMPANY_STATUSES = {
    "not_eligible_general_employer",
    "inactive_or_closed",
}

NON_STARTUP_CORPORATE_KEYWORDS = (
    "tata consultancy",
    "tcs",
    "infosys",
    "wipro",
    "hcl technologies",
    "hcltech",
    "cognizant",
    "accenture",
    "capgemini",
    "tech mahindra",
    "ibm india",
    "oracle",
    "sap labs",
    "microsoft",
    "google",
    "amazon",
    "meta platforms",
    "deloitte",
    "pricewaterhousecoopers",
    "pwc",
    "ernst & young",
    "kpmg",
    "randstad",
    "adecco",
    "teamlease",
    "quess corp",
)


def extract_domain(url: Optional[str]) -> Optional[str]:
    if not url:
        return None
    try:
        raw = url.strip()
        if not raw.startswith(("http://", "https://")):
            raw = f"https://{raw}"
        host = urlparse(raw).hostname or ""
        host = host.lower().lstrip("www.")
        return host or None
    except Exception:
        return None


def is_non_startup_employer_name(name: str) -> bool:
    norm = re.sub(r"[^a-z0-9\s&]", " ", (name or "").lower()).strip()
    if not norm:
        return True
    for kw in NON_STARTUP_CORPORATE_KEYWORDS:
        if re.search(rf"\b{re.escape(kw)}\b", norm):
            return True
    return False


class StartupEligibilityService:
    """Matches incoming employers against StartupAtlas directory and enforces startup-only rules."""

    @staticmethod
    def match_or_screen_employer(
        db: Session,
        company_name: str,
        website_url: Optional[str] = None,
        city: Optional[str] = None,
        state: Optional[str] = None,
        source_name: str = "aggregator",
    ) -> Tuple[str, Optional[Company]]:
        """
        Returns (decision, company):
        - 'eligible': Verified/recognized startup company
        - 'pending_review': Candidate startup awaiting admin verification
        - 'excluded': Known non-startup corporate or inactive entity
        """
        clean_name = (company_name or "").strip()
        if not clean_name:
            return "excluded", None

        slug = re.sub(r"[^a-z0-9]+", "-", clean_name.lower()).strip("-") or "startup"
        domain = extract_domain(website_url)

        filters = [
            Company.slug == slug,
            func.lower(Company.name) == clean_name.lower(),
            func.lower(Company.legal_name) == clean_name.lower(),
        ]
        if domain:
            filters.append(func.lower(Company.website_url).like(f"%{domain}%"))

        existing = (
            db.query(Company)
            .filter(Company.deleted_at.is_(None), or_(*filters))
            .first()
        )
        if existing:
            vs = (existing.verification_status or "").lower()
            op = (existing.operating_status or "active").lower()
            if vs in EXCLUDED_COMPANY_STATUSES or op in ("inactive", "closed"):
                return "excluded", existing
            if vs in ELIGIBLE_STARTUP_STATUSES:
                return "eligible", existing
            return "pending_review", existing

        if is_non_startup_employer_name(clean_name):
            return "excluded", None

        # Create candidate startup record in admin review queue
        candidate_slug = slug
        if db.query(Company).filter(Company.slug == candidate_slug).first():
            candidate_slug = f"{slug}-lead"

        candidate = Company(
            slug=candidate_slug,
            name=clean_name,
            website_url=website_url,
            city=city,
            state=state,
            country="India",
            verification_status="unverified_public_lead",
            dpiit_recognition_status="NOT_VERIFIED",
            job_availability="VERIFICATION REQUIRED",
            source_notes=f"Discovered via {source_name}; queued for startup eligibility review.",
        )
        db.add(candidate)
        db.flush()
        return "pending_review", candidate
