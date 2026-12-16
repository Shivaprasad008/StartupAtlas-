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


class SmartRecruitersCollector(BaseCollector):
    def __init__(self):
        super().__init__("smartrecruiters")

    async def fetch_jobs(self, company_identifier: str) -> List[Dict[str, Any]]:
        """
        Fetch published jobs from SmartRecruiters public Posting API:
        https://api.smartrecruiters.com/v1/companies/{company_identifier}/postings
        """
        url = f"https://api.smartrecruiters.com/v1/companies/{company_identifier}/postings"
        try:
            async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
                res = await client.get(url, headers={"User-Agent": "StartupAtlasIndia/1.0"})
                if res.status_code == 200:
                    data = res.json()
                    jobs = data.get("content", []) if isinstance(data, dict) else []
                    logger.info(f"SmartRecruiters fetched {len(jobs)} postings for {company_identifier}")
                    return jobs
                logger.warning(f"SmartRecruiters {company_identifier} returned {res.status_code}")
                return []
        except Exception as e:
            logger.error(f"Error fetching SmartRecruiters jobs for {company_identifier}: {e}")
            return []

    def normalize_job(self, raw_job: Dict[str, Any], company_id: str) -> Dict[str, Any]:
        title = raw_job.get("name", "Untitled Role")
        loc = raw_job.get("location") or {}
        city_raw = loc.get("city") or ""
        region_raw = loc.get("region") or ""
        loc_str = ", ".join(p for p in [city_raw, region_raw, loc.get("country")] if p)
        city, state = parse_indian_location(loc_str)

        dept = (raw_job.get("department") or {}).get("label") or ""
        role_cat = classify_role_category(title, dept)
        work_mode = "remote" if loc.get("remote") else normalize_work_mode(loc_str)
        emp_type = ((raw_job.get("typeOfEmployment") or {}).get("label") or "full-time").lower()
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
        ref = raw_job.get("ref") or ""
        company_slug = ((raw_job.get("company") or {}).get("identifier") or "").strip()
        job_id = str(raw_job.get("id") or "")
        app_url = f"https://jobs.smartrecruiters.com/{company_slug}/{job_id}" if company_slug and job_id else ref

        posted_at = datetime.now(timezone.utc)
        released = raw_job.get("releasedDate")
        if released:
            try:
                posted_at = datetime.fromisoformat(released.replace("Z", "+00:00"))
            except Exception:
                pass

        return {
            "company_id": company_id,
            "external_job_id": job_id,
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
            "source_platform": "smartrecruiters",
            "verification_status": "Pending Verification",
            "posted_at": posted_at,
            "skills": skills,
        }
