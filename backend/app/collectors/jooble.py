from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import httpx

from app.collectors.base import BaseCollector
from app.collectors.greenhouse import clean_html
from app.core.config import settings
from app.core.logging import logger
from app.ingestion.classifier import (
    classify_role_category,
    extract_education,
    extract_experience,
    extract_skills,
    normalize_work_mode,
    parse_indian_location,
)


class JoobleCollector(BaseCollector):
    """Official Jooble REST Search API collector (requires JOOBLE_API_KEY)."""

    def __init__(self, api_key: Optional[str] = None):
        super().__init__("jooble")
        self.api_key = api_key if api_key is not None else settings.JOOBLE_API_KEY

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key and self.api_key.strip())

    async def fetch_jobs(
        self,
        keywords: str = "startup developer",
        location: str = "India",
        page: int = 1,
    ) -> List[Dict[str, Any]]:
        if not self.is_configured or not settings.JOOBLE_ENABLED:
            logger.info("Jooble collector skipped: JOOBLE_API_KEY not configured or disabled.")
            return []

        url = f"https://jooble.org/api/{(self.api_key or '').strip()}"
        payload = {"keywords": keywords, "location": location, "page": page}
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                res = await client.post(
                    url,
                    json=payload,
                    headers={"Content-Type": "application/json", "User-Agent": "StartupAtlasIndia/1.0"},
                )
                if res.status_code == 200:
                    data = res.json()
                    jobs = data.get("jobs", [])
                    return jobs if isinstance(jobs, list) else []
                logger.warning(f"Jooble API returned status {res.status_code}")
                return []
        except Exception as e:
            logger.error(f"Jooble fetch error: {e}")
            return []

    def normalize_job(self, raw_job: Dict[str, Any], company_id: str = "") -> Dict[str, Any]:
        title = (raw_job.get("title") or "").strip() or "Role"
        company_name = (raw_job.get("company") or "").strip()
        snippet = clean_html(raw_job.get("snippet") or raw_job.get("description") or "")
        loc_text = (raw_job.get("location") or "India").strip()

        city, state = parse_indian_location(loc_text)
        work_mode = normalize_work_mode(loc_text, snippet)
        exp_min, exp_max, eligibility_label = extract_experience(title, snippet)
        intern = eligibility_label == "Internship"
        fresher = eligibility_label in ("Fresher Eligible", "Internship", "Entry Level") or (
            exp_min == 0 and (exp_max is None or exp_max <= 1)
        )
        skills = extract_skills(snippet)
        edu = extract_education(snippet)
        role_cat = classify_role_category(title, snippet)

        apply_url = (raw_job.get("link") or raw_job.get("url") or "").strip()
        ext_id = str(raw_job.get("id") or apply_url or f"{company_name}_{title}")

        return {
            "company_id": company_id,
            "company_name": company_name,
            "external_job_id": f"jooble_{ext_id}",
            "title": title,
            "role_category": role_cat,
            "description": snippet,
            "required_skills": skills,
            "experience_min": exp_min,
            "experience_max": exp_max,
            "experience_label": eligibility_label,
            "fresher_eligible": fresher,
            "internship_eligible": intern,
            "employment_type": "internship" if intern else "full_time",
            "work_mode": work_mode,
            "city": city,
            "state": state,
            "country": "India",
            "location_text": loc_text,
            "application_url": apply_url,
            "source_url": apply_url,
            "source_platform": "jooble",
            "education_requirements": edu,
            "status": "open",
            "verification_status": "Pending Verification",
            "last_verified_at": datetime.now(timezone.utc).replace(tzinfo=None),
        }
