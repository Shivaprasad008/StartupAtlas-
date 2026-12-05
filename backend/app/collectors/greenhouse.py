import re
import html
import json
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
import httpx
from app.collectors.base import BaseCollector
from app.core.logging import logger
from app.ingestion.classifier import (
    classify_role_category,
    extract_experience,
    extract_skills,
    extract_education,
    normalize_work_mode,
    parse_indian_location
)


def clean_html(raw_html: str) -> str:
    """Safely strip HTML tags and decode entities for plain text descriptions."""
    if not raw_html:
        return ""
    # Replace breaks and paragraphs with newlines
    text = re.sub(r'<(br|p|div|li)[^>]*>', '\n', raw_html, flags=re.IGNORECASE)
    text = re.sub(r'<[^>]+>', '', text)
    text = html.unescape(text)
    # Collapse excess whitespace
    text = re.sub(r'\n\s*\n', '\n\n', text)
    return text.strip()

class GreenhouseCollector(BaseCollector):
    def __init__(self):
        super().__init__("greenhouse")

    async def fetch_jobs(self, board_token: str) -> List[Dict[str, Any]]:
        """
        Fetch published jobs from public Greenhouse Job Board API.
        Reference: https://docs.greenhouse.io/job-board.html
        Endpoint: https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs?content=true
        """
        url = f"https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs?content=true"
        try:
            async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
                res = await client.get(url, headers={"User-Agent": "StartupJobsIndia/1.0 (Verification Engine)"})
                if res.status_code == 200:
                    data = res.json()
                    jobs = data.get("jobs", [])
                    logger.info(f"Greenhouse fetched {len(jobs)} jobs for {board_token}")
                    return jobs
                else:
                    logger.warning(f"Greenhouse board {board_token} returned {res.status_code}")
                    return []
        except Exception as e:
            logger.error(f"Error fetching Greenhouse jobs for {board_token}: {e}")
            return []

    def normalize_job(self, raw_job: Dict[str, Any], company_id: str) -> Dict[str, Any]:
        """Normalize Greenhouse schema into our standardized job dictionary."""
        location_obj = raw_job.get("location", {})
        location_name = location_obj.get("name", "India") if isinstance(location_obj, dict) else str(location_obj)
        if not location_name or location_name.strip() == "":
            location_name = "India"

        raw_content = raw_job.get("content", "") or ""
        plain_desc = clean_html(raw_content)

        title = (raw_job.get("title") or "").strip()
        work_mode = normalize_work_mode(location_name, plain_desc)
        role_category = classify_role_category(title, plain_desc)
        min_exp, max_exp, eligibility_label = extract_experience(title, plain_desc)
        skills = extract_skills(plain_desc)
        education = extract_education(plain_desc)

        departments = raw_job.get("departments", [])
        dept_name = departments[0].get("name") if departments and isinstance(departments, list) else None

        city, state = parse_indian_location(location_name)

        updated_at_str = raw_job.get("updated_at")
        pub_date = None
        if updated_at_str:
            try:
                pub_date = datetime.fromisoformat(updated_at_str.replace("Z", "+00:00")).replace(tzinfo=None)
            except Exception:
                pub_date = None

        is_internship = eligibility_label == "Internship"
        fresher_eligible = eligibility_label in ("Fresher Eligible", "Internship", "Entry Level") or (min_exp == 0 and (max_exp is None or max_exp <= 1))
        ext_id = str(raw_job.get("id"))
        # Greenhouse documented field: absolute_url
        # Reference: https://docs.greenhouse.io/job-board.html
        app_url = raw_job.get("absolute_url")

        # Validate URL before trusting it
        from app.utils.url_validator import validate_application_url
        url_valid, normalized_url, _url_err = validate_application_url(app_url)
        if url_valid and normalized_url:
            app_url = normalized_url
        initial_status = "Pending Verification" if url_valid else "Needs Reverification"

        return {
            "company_id": company_id,
            "external_job_id": ext_id,
            "source_platform": "greenhouse",
            "source_id": f"gh_{ext_id}",
            "title": title,
            "department": dept_name or role_category,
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
            "employment_type": "full-time",
            "location_text": location_name or (f"{city}, {state}" if city and state else "India"),
            "city": city,
            "state": state,
            "country": "India",
            "work_mode": work_mode,
            "application_url": app_url,
            "source_url": app_url,
            "posted_at": pub_date,
            "source_publication_date": pub_date,
            "certifications": "Not specified",
            "work_authorization": "Not specified",
            "last_verified_at": None,
            "last_seen_at": datetime.now(timezone.utc),
            "status": "open",
            "verification_status": initial_status,
            "data_confidence": "medium"
        }

