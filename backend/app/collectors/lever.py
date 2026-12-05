import json
from datetime import datetime, timezone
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

def map_lever_employment_type(commitment: str) -> str:
    """Map Lever commitment strings to standardized employment type"""
    c = (commitment or "").lower()
    if "intern" in c:
        return "internship"
    if "part" in c:
        return "part-time"
    if "contract" in c or "freelance" in c:
        return "contract"
    return "full-time"

class LeverCollector(BaseCollector):
    def __init__(self):
        super().__init__("lever")

    async def fetch_jobs(self, site_name: str) -> List[Dict[str, Any]]:
        """
        Fetch published jobs from public Lever Postings API:
        https://api.lever.co/v0/postings/{site_name}?mode=json
        """
        url = f"https://api.lever.co/v0/postings/{site_name}?mode=json"
        try:
            async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
                res = await client.get(url, headers={"User-Agent": "StartupJobsIndia/1.0 (Verification Engine)"})
                if res.status_code == 200:
                    data = res.json()
                    jobs = data if isinstance(data, list) else []
                    logger.info(f"Lever fetched {len(jobs)} postings for {site_name}")
                    return jobs
                else:
                    logger.warning(f"Lever site {site_name} returned {res.status_code}")
                    return []
        except Exception as e:
            logger.error(f"Error fetching Lever jobs for {site_name}: {e}")
            return []

    def normalize_job(self, raw_job: Dict[str, Any], company_id: str) -> Dict[str, Any]:
        """Normalize Lever posting into standardized job format matching Job model."""
        categories = raw_job.get("categories", {})
        location_name = categories.get("location") or ""
        team = categories.get("team") or categories.get("department") or ""
        commitment = categories.get("commitment") or "Full-time"
        workplace_type = (raw_job.get("workplaceType") or "").lower()

        # Build clean plain description with structured lists
        desc_parts = []
        raw_desc = raw_job.get("descriptionPlain") or clean_html(raw_job.get("description", ""))
        if raw_desc:
            desc_parts.append(raw_desc)

        lists = raw_job.get("lists", [])
        if isinstance(lists, list):
            for item in lists:
                if isinstance(item, dict):
                    hdr = item.get("text", "")
                    content = clean_html(item.get("content", ""))
                    if hdr or content:
                        desc_parts.append(f"\n{hdr}:\n{content}")

        additional = clean_html(raw_job.get("additionalPlain") or raw_job.get("additional") or "")
        if additional:
            desc_parts.append(f"\nAdditional Information:\n{additional}")

        plain_desc = "\n".join(desc_parts).strip()
        title = (raw_job.get("text") or "").strip()

        # Intelligent classification & entity extraction
        role_category = classify_role_category(title, plain_desc)
        min_exp, max_exp, eligibility_label = extract_experience(title, plain_desc)
        skills = extract_skills(plain_desc)
        education = extract_education(plain_desc)

        # Work mode & Indian location normalization
        combined_loc_text = f"{location_name} {workplace_type}"
        work_mode = normalize_work_mode(combined_loc_text, plain_desc)
        city, state = parse_indian_location(location_name)

        # Publication date from epoch ms
        created_at_ms = raw_job.get("createdAt")
        pub_date = None
        if created_at_ms and isinstance(created_at_ms, (int, float)):
            try:
                pub_date = datetime.fromtimestamp(created_at_ms / 1000.0, tz=timezone.utc).replace(tzinfo=None)
            except Exception:
                pub_date = None

        employment_type = map_lever_employment_type(commitment)
        is_internship = employment_type == "internship" or eligibility_label == "Internship"
        fresher_eligible = eligibility_label in ("Fresher Eligible", "Internship", "Entry Level") or (min_exp == 0 and (max_exp is None or max_exp <= 1))

        # Lever documented fields: applyUrl (direct apply form) and hostedUrl (hosted job page)
        # Reference: https://github.com/lever/postings-api
        app_url = raw_job.get("applyUrl") or raw_job.get("hostedUrl")
        source_url = raw_job.get("hostedUrl") or raw_job.get("applyUrl")
        ext_id = str(raw_job.get("id"))

        # Validate URL before trusting it
        from app.utils.url_validator import validate_application_url
        url_valid, normalized_url, _url_err = validate_application_url(app_url)
        if url_valid and normalized_url:
            app_url = normalized_url
        initial_status = "Pending Verification" if url_valid else "Needs Reverification"

        return {
            "company_id": company_id,
            "external_job_id": ext_id,
            "source_platform": "lever",
            "source_id": f"lever_{ext_id}",
            "title": title,
            "department": team or role_category,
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
            "country": "India",
            "location_text": location_name or (f"{city}, {state}" if city and state else "India"),
            "application_url": app_url,
            "source_url": source_url,
            "posted_at": pub_date,
            "source_publication_date": pub_date,
            "last_verified_at": None,
            "last_seen_at": datetime.utcnow(),
            "status": "open",
            "verification_status": initial_status,
            "data_confidence": "medium"
        }
