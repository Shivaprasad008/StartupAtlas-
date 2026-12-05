import re
import html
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


class FreshteamCollector(BaseCollector):
    """
    Collector for official Freshteam career portals (e.g., https://ninjacart.freshteam.com/jobs).
    Extracts published vacancies directly from official company career portals.
    """
    def __init__(self):
        super().__init__("freshteam")

    async def fetch_jobs(self, portal_identifier: str) -> List[Dict[str, Any]]:
        """
        Fetch published vacancies from Freshteam portal.
        `portal_identifier` can be a subdomain (e.g. 'ninjacart') or full URL.
        """
        if portal_identifier.startswith("http"):
            url = portal_identifier if portal_identifier.endswith("/jobs") else f"{portal_identifier.rstrip('/')}/jobs"
            base_url = portal_identifier.split("/jobs")[0]
        else:
            base_url = f"https://{portal_identifier}.freshteam.com"
            url = f"{base_url}/jobs"

        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
        }

        try:
            async with httpx.AsyncClient(timeout=20.0, follow_redirects=True, headers=headers) as client:
                res = await client.get(url)
                if res.status_code != 200:
                    logger.warning(f"Freshteam portal {url} returned HTTP {res.status_code}")
                    return []

                raw_html = res.text
                jobs: List[Dict[str, Any]] = []

                # Find job sections
                # Extract role list items with class="job-list-info"
                pattern = re.compile(
                    r'<a\s+href="(/jobs/([A-Za-z0-9_-]+)/([^"]+))"\s+class="job-title">([^<]+)</a>',
                    re.IGNORECASE
                )

                # Also find location and desc blocks
                matches = pattern.findall(raw_html)
                seen_ids = set()

                for job_path, job_id, slug, title in matches:
                    if job_id in seen_ids:
                        continue
                    seen_ids.add(job_id)

                    job_title = html.unescape(title.strip())
                    job_url = f"{base_url}{job_path}"

                    # Find nearby location block for this job
                    escaped_path = re.escape(job_path)
                    loc_match = re.search(
                        rf'href="{escaped_path}"\s+class="location-info">\s*([^<]+)<br/>\s*([^<]+)\s*</a>',
                        raw_html,
                        re.IGNORECASE
                    )
                    location = loc_match.group(1).strip() if loc_match else "India"
                    emp_type = loc_match.group(2).strip() if loc_match else "Full Time"

                    # Find nearby description snippet
                    desc_match = re.search(
                        rf'href="{escaped_path}"\s+class="job-desc text">\s*([^<]+)\s*</a>',
                        raw_html,
                        re.IGNORECASE
                    )
                    description = html.unescape(desc_match.group(1).strip()) if desc_match else ""

                    jobs.append({
                        "id": job_id,
                        "title": job_title,
                        "url": job_url,
                        "location": location,
                        "employment_type": emp_type,
                        "description": description,
                        "portal_url": url
                    })

                logger.info(f"Freshteam parsed {len(jobs)} live vacancies from {url}")
                return jobs

        except Exception as e:
            logger.error(f"Error fetching Freshteam jobs from {url}: {e}")
            return []

    def normalize_job(self, raw_job: Dict[str, Any], company_id: str) -> Dict[str, Any]:
        """Normalize raw Freshteam job into standard Job schema."""
        title = raw_job.get("title", "").strip()
        desc = raw_job.get("description", "")
        loc_str = raw_job.get("location", "India")
        emp_raw = raw_job.get("employment_type", "Full Time").lower()

        city, state = parse_indian_location(loc_str)
        role_category = classify_role_category(title, desc)
        min_exp, max_exp, elig_label = extract_experience(title, desc)
        skills = extract_skills(f"{title} {desc}")
        work_mode = normalize_work_mode(f"{title} {loc_str}")

        if "intern" in emp_raw:
            emp_type = "internship"
        elif "part" in emp_raw:
            emp_type = "part-time"
        elif "contract" in emp_raw:
            emp_type = "contract"
        else:
            emp_type = "full-time"

        fresher_eligible = elig_label == "Fresher Eligible" or (min_exp == 0 and (max_exp is None or max_exp <= 1))
        internship_eligible = "intern" in title.lower() or elig_label == "Internship"

        return {
            "title": title,
            "department": raw_job.get("department") or role_category,
            "role_category": role_category,
            "description": desc or f"{title} at official career portal",
            "requirements": desc,
            "required_skills": skills if skills else [role_category],
            "experience_min": min_exp,
            "experience_max": max_exp,
            "experience_label": f"{min_exp}-{max_exp} years" if (min_exp is not None and max_exp is not None) else ("0-1 years" if fresher_eligible else None),
            "fresher_eligible": fresher_eligible,
            "internship_eligible": internship_eligible,
            "eligibility_label": elig_label,
            "education_requirements": extract_education(desc),
            "employment_type": emp_type,
            "work_mode": work_mode,
            "city": city,
            "state": state,
            "country": "India",
            "location_text": loc_str,
            "application_url": raw_job.get("url"),
            "source_url": raw_job.get("portal_url"),
            "source_platform": "freshteam",
            "external_job_id": raw_job.get("id"),
        }
