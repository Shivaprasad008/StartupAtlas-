from datetime import datetime, timezone
from typing import Any, Dict, List
import httpx
from app.collectors.base import BaseCollector
from app.core.logging import logger
from app.ingestion.classifier import (
    classify_role_category,
    extract_education,
    extract_experience,
    extract_skills,
    normalize_work_mode,
    parse_indian_location,
)


class WorkableCollector(BaseCollector):
    def __init__(self):
        super().__init__("workable")

    async def fetch_jobs(self, account_slug: str) -> List[Dict[str, Any]]:
        """
        Fetch published jobs from Workable public widget API:
        https://apply.workable.com/api/v1/widget/accounts/{account_slug}
        """
        url = f"https://apply.workable.com/api/v1/widget/accounts/{account_slug}"
        try:
            async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
                res = await client.get(url, headers={"User-Agent": "StartupAtlasIndia/1.0"})
                if res.status_code == 200:
                    data = res.json()
                    jobs = data.get("jobs", []) if isinstance(data, dict) else []
                    logger.info(f"Workable fetched {len(jobs)} postings for {account_slug}")
                    return jobs
                logger.warning(f"Workable account {account_slug} returned {res.status_code}")
                return []
        except Exception as e:
            logger.error(f"Error fetching Workable jobs for {account_slug}: {e}")
            return []

    def normalize_job(self, raw_job: Dict[str, Any], company_id: str) -> Dict[str, Any]:
        title = raw_job.get("title", "Untitled Role")
        loc_str = ", ".join(
            p for p in [raw_job.get("city"), raw_job.get("state"), raw_job.get("country")] if p
        )
        city, state = parse_indian_location(loc_str)
        dept = raw_job.get("department") or ""
        role_cat = classify_role_category(title, dept)
        work_mode = "remote" if raw_job.get("telecommuting") else normalize_work_mode(loc_str)

        emp_type = (raw_job.get("employment_type") or "full-time").lower()
        if "intern" in emp_type or "intern" in title.lower():
            emp_type = "internship"
        elif "part" in emp_type:
            emp_type = "part-time"
        elif "contract" in emp_type:
            emp_type = "contract"
        else:
            emp_type = "full-time"

        exp_min, exp_max, exp_level = extract_experience(title, "")
        is_fresher = "fresher" in exp_level.lower() or "intern" in emp_type
        skills = extract_skills(f"{title} {dept}")
        edu = extract_education(title)
        app_url = raw_job.get("url") or raw_job.get("application_url") or ""

        posted_at = datetime.now(timezone.utc)
        published_on = raw_job.get("published_on")
        if published_on:
            try:
                posted_at = datetime.fromisoformat(published_on.replace("Z", "+00:00"))
            except Exception:
                pass

        return {
            "company_id": company_id,
            "external_job_id": str(raw_job.get("shortcode") or app_url),
            "title": title,
            "department": dept,
            "role_category": role_cat,
            "description": f"{title} ({dept}) at {loc_str}".strip(),
            "requirements": None,
            "work_mode": work_mode,
            "employment_type": emp_type,
            "experience_min_years": exp_min,
            "experience_max_years": exp_max,
            "is_fresher_friendly": is_fresher,
            "experience_level": exp_level,
            "education_required": edu,
            "city": city,
            "state": state,
            "country": "India",
            "salary_min": None,
            "salary_max": None,
            "salary_currency": "INR",
            "application_url": app_url,
            "source_platform": "workable",
            "verification_status": "Pending Verification",
            "posted_at": posted_at,
            "skills": skills,
        }
