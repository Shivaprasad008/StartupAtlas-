import re
import asyncio
from datetime import datetime
from typing import List, Dict, Any, Optional, Tuple
import httpx

from app.collectors.base import BaseCollector
from app.core.config import settings
from app.core.logging import logger
from app.utils.location_registry import (
    normalize_indian_city,
    resolve_state_for_city,
    ALL_INDIAN_STATES_AND_UTS,
    CANONICAL_CITY_MAP
)

# Adzuna API base URL pattern
ADZUNA_BASE_URL = "https://api.adzuna.com/v1/api/jobs"

class AdzunaCollector(BaseCollector):
    """
    Official Adzuna Search API Collector for India.
    API documentation: https://developer.adzuna.com/docs/search
    Terms of service: https://developer.adzuna.com/docs/terms_of_service
    """
    def __init__(self, app_id: Optional[str] = None, app_key: Optional[str] = None, country: str = "in"):
        super().__init__("adzuna")
        self.app_id = app_id or settings.ADZUNA_APP_ID
        self.app_key = app_key or settings.ADZUNA_APP_KEY
        self.country = (country or settings.ADZUNA_COUNTRY or "in").lower()
        self.base_url = f"{ADZUNA_BASE_URL}/{self.country}/search"

    def is_configured(self) -> bool:
        """Check if valid credentials are provided."""
        return bool(self.app_id and self.app_key and settings.ADZUNA_ENABLED)

    async def fetch_jobs(
        self,
        what: str = "developer",
        where: Optional[str] = None,
        page: int = 1,
        results_per_page: int = 20,
        max_retries: int = 3
    ) -> Dict[str, Any]:
        """
        Fetch paginated job search results from Adzuna API.
        Returns dict with keys: 'results', 'total', 'page', 'error', 'status_code'
        """
        if not self.is_configured():
            return {
                "results": [],
                "total": 0,
                "page": page,
                "error": "Adzuna credentials not configured (ADZUNA_APP_ID / ADZUNA_APP_KEY)",
                "status_code": 401
            }

        url = f"{self.base_url}/{page}"
        params = {
            "app_id": self.app_id,
            "app_key": self.app_key,
            "results_per_page": results_per_page,
            "what": what,
            "content-type": "application/json"
        }
        if where:
            params["where"] = where

        headers = {
            "User-Agent": "StartupAtlas-India/1.0 (+https://startupatlas.in)",
            "Accept": "application/json"
        }

        backoff = 1.0
        for attempt in range(1, max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=15.0) as client:
                    resp = await client.get(url, params=params, headers=headers)
                    if resp.status_code == 200:
                        data = resp.json()
                        return {
                            "results": data.get("results", []),
                            "total": data.get("count", 0),
                            "page": page,
                            "error": None,
                            "status_code": 200
                        }
                    elif resp.status_code == 429:
                        logger.warning(f"Adzuna rate limit (429) on attempt {attempt}, backing off {backoff}s...")
                        await asyncio.sleep(backoff)
                        backoff *= 2.0
                        continue
                    elif resp.status_code in (401, 403):
                        logger.error(f"Adzuna authentication failed ({resp.status_code}): {resp.text[:200]}")
                        return {
                            "results": [],
                            "total": 0,
                            "page": page,
                            "error": f"Adzuna Auth Failed ({resp.status_code}): {resp.text[:100]}",
                            "status_code": resp.status_code
                        }
                    else:
                        logger.warning(f"Adzuna HTTP {resp.status_code}: {resp.text[:200]}")
                        if attempt == max_retries:
                            return {
                                "results": [],
                                "total": 0,
                                "page": page,
                                "error": f"Adzuna HTTP {resp.status_code}",
                                "status_code": resp.status_code
                            }
                        await asyncio.sleep(backoff)
                        backoff *= 1.5
            except httpx.RequestError as e:
                logger.error(f"Adzuna request error (attempt {attempt}/{max_retries}): {e}")
                if attempt == max_retries:
                    return {
                        "results": [],
                        "total": 0,
                        "page": page,
                        "error": str(e),
                        "status_code": 0
                    }
                await asyncio.sleep(backoff)
                backoff *= 1.5

        return {"results": [], "total": 0, "page": page, "error": "Max retries exceeded", "status_code": 0}

    def normalize_job(self, raw_job: Dict[str, Any], company_id: str) -> Dict[str, Any]:
        """Normalize Adzuna job payload to internal canonical job schema."""
        raw_title = (raw_job.get("title") or "").strip()
        raw_desc = (raw_job.get("description") or "").strip()
        redirect_url = (raw_job.get("redirect_url") or "").strip()
        adzuna_id = str(raw_job.get("id") or "").strip()

        # 1. Company Name
        company_obj = raw_job.get("company") or {}
        company_name = (company_obj.get("display_name") or "Startup").strip()

        # 2. Location Normalization
        loc_obj = raw_job.get("location") or {}
        display_loc = (loc_obj.get("display_name") or "").strip()
        areas = loc_obj.get("area") or []
        latitude = raw_job.get("latitude")
        longitude = raw_job.get("longitude")

        norm_city, norm_state, is_pan_india = self._parse_location(display_loc, areas)

        # 3. Work Mode Classification
        work_mode = self._classify_work_mode(raw_title, raw_desc, display_loc)

        # 4. Experience & Fresher Classification
        exp_min, exp_max, exp_label, is_fresher, elig_label = self._classify_experience(raw_title, raw_desc)

        # 5. Role Category & Department
        category_obj = raw_job.get("category") or {}
        cat_label = category_obj.get("label") or ""
        role_category, department = self._classify_category(raw_title, cat_label)

        # 6. Employment Type
        contract_type = (raw_job.get("contract_type") or "").lower()
        contract_time = (raw_job.get("contract_time") or "").lower()
        employment_type = "full-time"
        if "part" in contract_time:
            employment_type = "part-time"
        elif "contract" in contract_type:
            employment_type = "contract"
        elif "intern" in raw_title.lower() or "intern" in raw_desc.lower()[:200]:
            employment_type = "internship"

        # 7. Compensation
        sal_min = raw_job.get("salary_min")
        sal_max = raw_job.get("salary_max")
        salary_min = float(sal_min) if sal_min is not None else None
        salary_max = float(sal_max) if sal_max is not None else None

        # 8. Publication Date
        created_str = raw_job.get("created")
        posted_at = None
        if created_str:
            try:
                # ISO format '2026-03-12T18:07:39Z'
                posted_at = datetime.fromisoformat(created_str.replace("Z", "+00:00"))
            except Exception:
                posted_at = datetime.utcnow()

        return {
            "company_id": company_id,
            "company_name": company_name,
            "external_job_id": adzuna_id,
            "source_platform": "adzuna",
            "title": raw_title,
            "department": department,
            "role_category": role_category,
            "description": raw_desc,
            "requirements": raw_desc[:500] if len(raw_desc) > 500 else raw_desc,
            "city": norm_city,
            "state": norm_state,
            "country": "India",
            "location_text": display_loc or (f"{norm_city}, {norm_state}" if norm_city else "India"),
            "latitude": latitude,
            "longitude": longitude,
            "is_pan_india": is_pan_india,
            "work_mode": work_mode,
            "employment_type": employment_type,
            "experience_min": exp_min,
            "experience_max": exp_max,
            "experience_label": exp_label,
            "fresher_eligible": is_fresher,
            "internship_eligible": employment_type == "internship",
            "eligibility_label": elig_label,
            "salary_min": salary_min,
            "salary_max": salary_max,
            "salary_currency": "INR",
            "salary_period": "annual",
            "application_url": redirect_url,
            "source_url": redirect_url,
            "posted_at": posted_at,
            "source_publication_date": posted_at,
            "verification_status": "Verified Open",
            "lifecycle_status": "live",
            "source_status": "active"
        }

    def _parse_location(self, display_loc: str, areas: List[str]) -> Tuple[Optional[str], Optional[str], bool]:
        """Normalize location into (city, state, is_pan_india)."""
        combined = f"{display_loc} {' '.join(areas)}".lower()

        # Check for Pan-India / Remote / All India
        if any(kw in combined for kw in ["all india", "pan india", "anywhere in india", "remote in india"]):
            return None, "All India", True

        # Check known canonical cities
        norm_city = None
        norm_state = None

        for part in [display_loc] + list(reversed(areas)):
            clean_part = part.strip()
            city_candidate = normalize_indian_city(clean_part)
            if city_candidate:
                norm_city = city_candidate
                norm_state = resolve_state_for_city(norm_city)
                break

        # If no city matched, check if an Indian state is directly named
        if not norm_state:
            for state_name in ALL_INDIAN_STATES_AND_UTS:
                if re.search(r'\b' + re.escape(state_name.lower()) + r'\b', combined):
                    norm_state = state_name
                    break

        if not norm_city and not norm_state:
            return None, "All India", True

        return norm_city, norm_state, False

    def _classify_work_mode(self, title: str, desc: str, loc: str) -> str:
        """Classify work mode strictly: onsite, hybrid, remote, or not_specified."""
        text = f"{title} {desc} {loc}".lower()

        # 1. Explicit Remote
        if any(kw in text for kw in ["remote", "work from home", "wfh", "telecommute", "anywhere"]):
            if "hybrid" not in text and "in-office" not in text and "on-site" not in text:
                return "remote"

        # 2. Explicit Hybrid
        if "hybrid" in text or "flexible location" in text:
            return "hybrid"

        # 3. Explicit On-site / Office
        if any(kw in text for kw in [
            "on-site", "onsite", "in-office", "work from office", "wfo",
            "office based", "office-based", "at our office", "in office"
        ]):
            return "onsite"

        # Requirement 4: Do NOT assume unspecified is on-site simply because a city is listed!
        return "not_specified"

    def _classify_experience(self, title: str, desc: str) -> Tuple[Optional[int], Optional[int], str, bool, str]:
        """
        Classify experience requirement into:
        (exp_min, exp_max, exp_label, is_fresher, elig_label)
        """
        text = f"{title} {desc}".lower()

        # Check Fresher / Intern / Entry-level
        is_fresher_title = any(kw in title.lower() for kw in ["fresher", "intern", "trainee", "graduate engineer", "entry level"])
        is_fresher_desc = any(kw in text for kw in [
            "freshers eligible", "fresher can apply", "freshers can apply",
            "0-1 years", "0 - 1 years", "0 to 1 year", "no experience required",
            "college graduate", "batch of 2024", "batch of 2025", "batch of 2026"
        ])

        if is_fresher_title or is_fresher_desc:
            return 0, 1, "0–1 years", True, "Fresher Eligible"

        # Check for range: 'X to Y years', 'X-Y years', 'X - Y yrs'
        range_match = re.search(r'(\d+)\s*(?:-|to)\s*(\d+)\s*(?:years?|yrs?)', text)
        if range_match:
            mi = int(range_match.group(1))
            ma = int(range_match.group(2))
            if mi <= 1 and ma <= 2:
                return mi, ma, "0–1 years", mi == 0, "Fresher Eligible" if mi == 0 else "Entry Level"
            elif mi >= 1 and ma <= 3:
                return mi, ma, "1–3 years", False, "Experienced"
            elif mi >= 3 and ma <= 5:
                return mi, ma, "3–5 years", False, "Experienced"
            elif mi >= 5 and ma <= 10:
                return mi, ma, "5–10 years", False, "Experienced"
            elif mi >= 10:
                return mi, ma, "10+ years", False, "Senior"
            else:
                return mi, ma, f"{mi}–{ma} years", False, "Experienced"

        # Check for minimum: 'X+ years', 'minimum X years', 'at least X years'
        min_match = re.search(r'(?:at least|minimum|\+)?\s*(\d+)\+?\s*(?:years?|yrs?)\s*(?:of)?\s*(?:relevant\s*)?experience', text)
        if min_match:
            mi = int(min_match.group(1))
            if mi == 0:
                return 0, 1, "0–1 years", True, "Fresher Eligible"
            elif mi == 1:
                return 1, 3, "1–3 years", False, "Experienced"
            elif mi in (2, 3):
                return mi, 5, "1–3 years" if mi == 2 else "3–5 years", False, "Experienced"
            elif mi in (4, 5):
                return mi, 8, "3–5 years" if mi == 4 else "5–10 years", False, "Experienced"
            elif mi >= 6 and mi < 10:
                return mi, 12, "5–10 years", False, "Senior"
            elif mi >= 10:
                return mi, None, "10+ years", False, "Senior"

        # Unspecified
        return None, None, "Not specified", False, "Eligibility Unclear"

    def _classify_category(self, title: str, adzuna_cat: str) -> Tuple[str, str]:
        """Categorize job into startup verticals and department."""
        t = title.lower()

        if any(kw in t for kw in ["ai", "machine learning", "deep learning", "nlp", "llm", "computer vision", "data scientist"]):
            return "AI / Machine Learning", "Engineering"
        if any(kw in t for kw in ["data engineer", "data analyst", "business intelligence", "analytics", "sql"]):
            return "Data & Analytics", "Engineering"
        if any(kw in t for kw in ["full stack", "fullstack", "backend", "frontend", "software", "developer", "engineer", "golang", "python", "react", "node"]):
            return "Software Engineering", "Engineering"
        if any(kw in t for kw in ["product manager", "product lead", "product owner", "associate product"]):
            return "Product Management", "Product"
        if any(kw in t for kw in ["designer", "ui/ux", "product designer", "graphic", "visual"]):
            return "Design & UX", "Design"
        if any(kw in t for kw in ["sales", "business development", "bdr", "sdr", "account executive"]):
            return "Sales & Growth", "Sales"
        if any(kw in t for kw in ["marketing", "growth", "seo", "content", "social media", "brand"]):
            return "Marketing & Growth", "Marketing"
        if any(kw in t for kw in ["hr", "human resources", "talent", "recruiter", "people"]):
            return "People & HR", "Human Resources"
        if any(kw in t for kw in ["finance", "accounting", "operations", "legal", "compliance"]):
            return "Finance & Operations", "Operations"

        return "Technology & Startups", adzuna_cat or "General"
