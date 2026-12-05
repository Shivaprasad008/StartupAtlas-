import json
from datetime import datetime
from typing import List, Dict, Any, Optional
import httpx
from app.collectors.base import BaseCollector
from app.core.logging import logger
from app.ingestion.normalizer import clean_html
from app.ingestion.classifier import (
    classify_role_category,
    extract_experience,
    extract_skills,
    extract_education,
    normalize_work_mode,
    parse_indian_location
)

def map_ashby_employment_type(emp_type: str) -> str:
    """Map Ashby employment type strings to standard lowercase enum"""
    t = (emp_type or "").lower()
    if "intern" in t:
        return "internship"
    if "part" in t:
        return "part-time"
    if "contract" in t or "freelance" in t:
        return "contract"
    return "full-time"

class AshbyCollector(BaseCollector):
    def __init__(self):
        super().__init__("ashby")

    async def fetch_jobs(self, organization_hosted_name: str) -> List[Dict[str, Any]]:
        """
        Fetch published jobs from public Ashby Job Posting API:
        https://api.ashbyhq.com/posting-api/job-board/{organization_hosted_name}
        Reference: https://developers.ashbyhq.com/docs/public-job-posting-api
        """
        url = f"https://api.ashbyhq.com/posting-api/job-board/{organization_hosted_name}"
        try:
            async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
                res = await client.get(url, headers={"User-Agent": "StartupJobsIndia/1.0 (Verification Engine)"})
                if res.status_code == 200:
                    data = res.json()
                    # Ashby public API returns 'results' as primary collection with fallback to 'jobs'
                    jobs = data.get("results") or data.get("jobs", [])
                    logger.info(f"Ashby fetched {len(jobs)} postings for {organization_hosted_name}")
                    return jobs if isinstance(jobs, list) else []
                else:
                    logger.warning(f"Ashby board {organization_hosted_name} returned {res.status_code}")
                    return []
        except Exception as e:
            logger.error(f"Error fetching Ashby jobs for {organization_hosted_name}: {e}")
            return []

    def normalize_job(self, raw_job: Dict[str, Any], company_id: str) -> Dict[str, Any]:
        """Normalize Ashby job schema into standardized dictionary matching Job model."""
        title = (raw_job.get("title") or "").strip()
        dept = raw_job.get("departmentName") or raw_job.get("teamName")

        # Description extraction
        plain_desc = raw_job.get("descriptionPlain") or clean_html(raw_job.get("descriptionHtml", ""))

        # Location parsing
        loc_name = raw_job.get("locationName") or ""
        city = raw_job.get("locationCity")
        state = raw_job.get("locationRegion")
        country = raw_job.get("locationCountry") or "India"

        if not city or not state:
            parsed_city, parsed_state = parse_indian_location(loc_name)
            city = city or parsed_city
            state = state or parsed_state

        is_remote = bool(raw_job.get("isRemote"))
        if is_remote:
            work_mode = "remote"
        else:
            work_mode = normalize_work_mode(loc_name, plain_desc)

        # Entity classification
        role_category = classify_role_category(title, plain_desc)
        min_exp, max_exp, eligibility_label = extract_experience(title, plain_desc)
        skills = extract_skills(plain_desc)
        education = extract_education(plain_desc)

        employment_type = map_ashby_employment_type(raw_job.get("employmentType", "FullTime"))
        is_internship = employment_type == "internship" or eligibility_label == "Internship"
        fresher_eligible = eligibility_label in ("Fresher Eligible", "Internship", "Entry Level") or (min_exp == 0 and (max_exp is None or max_exp <= 1))

        # Compensation parsing
        salary_min = None
        salary_max = None
        salary_currency = "INR"
        salary_period = "annual"

        compensation = raw_job.get("compensation")
        if isinstance(compensation, dict):
            summary_comps = compensation.get("summaryComponents")
            if isinstance(summary_comps, list) and len(summary_comps) > 0 and isinstance(summary_comps[0], dict):
                first_comp = summary_comps[0]
                salary_min = first_comp.get("minValue")
                salary_max = first_comp.get("maxValue")
                salary_currency = first_comp.get("currency") or "INR"
                salary_period = (first_comp.get("interval") or "annual").lower()
            else:
                salary_min = compensation.get("minCompensation") or compensation.get("minValue")
                salary_max = compensation.get("maxCompensation") or compensation.get("maxValue")
                salary_currency = compensation.get("currency") or "INR"

        # Publication dates
        pub_date = None
        pub_str = raw_job.get("publishedAt")
        if pub_str:
            try:
                pub_date = datetime.fromisoformat(pub_str.replace("Z", "+00:00")).replace(tzinfo=None)
            except Exception:
                pub_date = None

        deadline = None
        expires_str = raw_job.get("expiresAt")
        if expires_str:
            try:
                deadline = datetime.fromisoformat(expires_str.replace("Z", "+00:00")).replace(tzinfo=None)
            except Exception:
                deadline = None

        # Ashby documented fields: applyUrl (direct apply) and jobUrl (hosted job page)
        # Reference: https://developers.ashbyhq.com/docs/public-job-posting-api
        app_url = raw_job.get("applyUrl") or raw_job.get("jobUrl")
        source_url = raw_job.get("jobUrl") or raw_job.get("applyUrl")
        ext_id = str(raw_job.get("id"))

        # Validate URL before trusting it
        from app.utils.url_validator import validate_application_url
        url_valid, normalized_url, _url_err = validate_application_url(app_url)
        if url_valid and normalized_url:
            app_url = normalized_url
        # If URL is invalid, keep original but mark status accordingly
        initial_status = "Pending Verification" if url_valid else "Needs Reverification"

        return {
            "company_id": company_id,
            "external_job_id": ext_id,
            "source_platform": "ashby",
            "source_id": f"ashby_{ext_id}",
            "title": title,
            "department": dept or role_category,
            "role_category": role_category,
            "description": plain_desc or title,
            "requirements": plain_desc[:1500] if plain_desc else "Not specified",
            "skills": skills,
            "required_skills": json.dumps(skills) if skills else None,
            "min_experience": min_exp,
            "max_experience": max_exp,
            "experience_min": min_exp,
            "experience_max": max_exp,
            "experience_label": f"{min_exp}-{max_exp} years" if (min_exp is not None and max_exp is not None) else (f"{min_exp}+ years" if min_exp else None),
            "eligibility_label": eligibility_label,
            "fresher_eligible": fresher_eligible,
            "internship_eligible": is_internship,
            "education_requirements": education,
            "employment_type": employment_type,
            "work_mode": work_mode,
            "city": city,
            "state": state,
            "country": country,
            "location_text": loc_name or (f"{city}, {state}" if city and state else "India"),
            "salary_min": float(salary_min) if salary_min is not None else None,
            "salary_max": float(salary_max) if salary_max is not None else None,
            "salary_currency": salary_currency,
            "salary_period": salary_period,
            "application_url": app_url,
            "source_url": source_url,
            "posted_at": pub_date,
            "source_publication_date": pub_date,
            "application_deadline": deadline,
            "last_verified_at": None,
            "last_seen_at": datetime.utcnow(),
            "status": "open",
            "verification_status": initial_status,
            "data_confidence": "medium"
        }
