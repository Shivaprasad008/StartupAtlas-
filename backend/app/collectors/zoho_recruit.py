from datetime import datetime, timezone
from typing import List, Dict, Any
import json
import httpx
from app.collectors.base import BaseCollector
from app.collectors.greenhouse import clean_html
from app.core.logging import logger
from app.ingestion.classifier import (
    classify_role_category,
    extract_experience,
    extract_skills,
    extract_education,
    normalize_work_mode,
    parse_indian_location,
)


class ZohoRecruitCollector(BaseCollector):
    """Collector for public Zoho Recruit career portals."""

    def __init__(self):
        super().__init__("zoho_recruit")

    async def fetch_jobs(self, board_token: str) -> List[Dict[str, Any]]:
        """
        Fetch published job openings from a company's public Zoho Recruit portal.
        Supports either full portal base URL or Zoho Recruit org slug.
        """
        base = board_token.strip().rstrip("/")
        if base.startswith("http://") or base.startswith("https://"):
            url = f"{base}/recruit/v2/public/Job_Openings"
        else:
            url = f"https://{base}.zohorecruit.in/recruit/v2/public/Job_Openings"

        try:
            async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
                res = await client.get(
                    url,
                    headers={"User-Agent": "StartupAtlasIndia/1.0 (Official Careers Verification)"},
                )
                if res.status_code == 200:
                    payload = res.json()
                    jobs = payload.get("data", payload.get("jobs", []))
                    if isinstance(jobs, list):
                        logger.info(f"Zoho Recruit fetched {len(jobs)} jobs for {board_token}")
                        return jobs
                    return []
                logger.warning(f"Zoho Recruit board {board_token} returned {res.status_code}")
                return []
        except Exception as e:
            logger.error(f"Error fetching Zoho Recruit jobs for {board_token}: {e}")
            return []

    def normalize_job(self, raw_job: Dict[str, Any], company_id: str) -> Dict[str, Any]:
        title = raw_job.get("Job_Opening_Name") or raw_job.get("Posting_Title") or raw_job.get("title") or "Role"
        description = clean_html(raw_job.get("Job_Description") or raw_job.get("description") or "")
        city_raw = raw_job.get("City") or raw_job.get("Location") or "India"
        state_raw = raw_job.get("State") or ""
        loc_text = f"{city_raw}, {state_raw}".strip(", ") if state_raw else str(city_raw)

        city, state = parse_indian_location(loc_text)
        country = "India"
        work_mode = normalize_work_mode(loc_text, description)
        exp_min, exp_max, eligibility_label = extract_experience(title, description)
        intern = eligibility_label == "Internship"
        fresher = eligibility_label in ("Fresher Eligible", "Internship", "Entry Level") or (
            exp_min == 0 and (exp_max is None or exp_max <= 1)
        )
        exp_label = eligibility_label
        skills = extract_skills(description)
        edu = extract_education(description)
        role_cat = classify_role_category(title, description)

        apply_url = raw_job.get("Job_Opening_URL") or raw_job.get("apply_url") or ""
        ext_id = str(raw_job.get("id") or raw_job.get("Job_Opening_ID") or title)

        return {
            "company_id": company_id,
            "external_id": f"zoho_{ext_id}",
            "title": title,
            "department": raw_job.get("Department") or raw_job.get("Industry"),
            "role_category": role_cat,
            "description": description,
            "required_skills": json.dumps(skills),
            "experience_min": exp_min,
            "experience_max": exp_max,
            "experience_label": exp_label,
            "fresher_eligible": fresher,
            "internship_eligible": intern,
            "employment_type": "internship" if intern else "full_time",
            "work_mode": work_mode,
            "city": city,
            "state": state,
            "country": country,
            "location_text": loc_text or "India",
            "application_url": apply_url,
            "source_url": apply_url,
            "source_platform": "zoho_recruit",
            "education_requirements": edu,
            "status": "open",
            "verification_status": "Verified Open" if apply_url else "Pending Verification",
            "last_verified_at": datetime.now(timezone.utc).replace(tzinfo=None),
        }
