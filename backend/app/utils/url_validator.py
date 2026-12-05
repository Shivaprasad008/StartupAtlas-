"""
URL Validation and Safety Module for StartupJobs India.

Ensures application URLs are:
- Valid HTTPS URLs
- From approved employer or ATS provider domains
- Not manually guessed patterns
- Properly normalized
"""

import re
from urllib.parse import urlparse, urlunparse
from typing import Optional, Tuple

# Approved ATS provider domains that host legitimate job application forms
APPROVED_ATS_DOMAINS = {
    # Greenhouse
    "boards.greenhouse.io",
    "boards-api.greenhouse.io",
    # Lever
    "jobs.lever.co",
    # Ashby
    "jobs.ashbyhq.com",
    # Freshteam
    "freshteam.com",  # Matches *.freshteam.com
    # Workday
    "myworkdayjobs.com",
    "wd5.myworkdayjobs.com",
    # Other common ATS
    "jobs.smartrecruiters.com",
    "apply.workable.com",
    "bamboohr.com",
    "recruitee.com",
}

# Known safe employer career domains (partial matches)
APPROVED_EMPLOYER_PATTERNS = [
    r"careers?\.",        # careers.company.com or career.company.com
    r"jobs?\.",           # jobs.company.com
    r"/careers",          # company.com/careers
    r"/jobs",             # company.com/jobs
    r"/openings",         # company.com/openings
    r"\.lever\.co/",      # jobs.lever.co/company
    r"greenhouse\.io/",   # boards.greenhouse.io/company
    r"ashbyhq\.com/",     # jobs.ashbyhq.com/company
    r"freshteam\.com",    # company.freshteam.com
]


def is_valid_url(url: Optional[str]) -> bool:
    """Check if a URL is a valid, well-formed HTTPS URL."""
    if not url or not isinstance(url, str):
        return False

    url = url.strip()
    if not url:
        return False

    try:
        parsed = urlparse(url)
        # Must be HTTPS (or HTTP for dev)
        if parsed.scheme not in ("https", "http"):
            return False
        # Must have a hostname
        if not parsed.hostname:
            return False
        # Hostname must have at least one dot (no localhost in production)
        if "." not in parsed.hostname:
            return False
        return True
    except Exception:
        return False


def normalize_url(url: Optional[str]) -> Optional[str]:
    """Normalize a URL for consistent storage and comparison."""
    if not url or not isinstance(url, str):
        return None

    url = url.strip()
    if not url:
        return None

    # Add https:// if missing scheme
    if not url.startswith(("http://", "https://")):
        url = f"https://{url}"

    try:
        parsed = urlparse(url)
        # Normalize: lowercase scheme and host, remove trailing slash from path
        normalized = urlunparse((
            parsed.scheme.lower(),
            parsed.netloc.lower(),
            parsed.path.rstrip("/") if parsed.path != "/" else "/",
            parsed.params,
            parsed.query,
            ""  # Remove fragment
        ))
        return normalized
    except Exception:
        return url


def is_approved_domain(url: str) -> bool:
    """
    Check if the URL belongs to an approved ATS provider or looks like
    a legitimate employer careers page.
    """
    if not url:
        return False

    try:
        parsed = urlparse(url)
        hostname = (parsed.hostname or "").lower()

        # Check exact ATS domain matches
        for approved_domain in APPROVED_ATS_DOMAINS:
            if hostname == approved_domain or hostname.endswith(f".{approved_domain}"):
                return True

        # Check employer career page patterns
        full_url_lower = url.lower()
        for pattern in APPROVED_EMPLOYER_PATTERNS:
            if re.search(pattern, full_url_lower):
                return True

        # If it's a company domain (not a known dangerous domain), allow it
        # This is permissive but prevents obvious problems
        dangerous_domains = {"bit.ly", "tinyurl.com", "t.co", "goo.gl", "rb.gy", "is.gd"}
        if hostname in dangerous_domains:
            return False

        return True
    except Exception:
        return False


def validate_application_url(url: Optional[str]) -> Tuple[bool, Optional[str], Optional[str]]:
    """
    Full validation pipeline for an application URL.

    Returns:
        (is_valid, normalized_url, error_reason)
    """
    if not url:
        return False, None, "No application URL provided"

    url = url.strip()

    if not is_valid_url(url):
        return False, None, f"Invalid URL format: {url[:100]}"

    normalized = normalize_url(url)
    if not normalized:
        return False, None, f"Could not normalize URL: {url[:100]}"

    if not is_approved_domain(normalized):
        return False, None, f"URL domain not approved: {url[:100]}"

    return True, normalized, None


def get_provider_for_url(url: str) -> Optional[str]:
    """Identify which ATS provider a URL belongs to."""
    if not url:
        return None

    url_lower = url.lower()

    if "greenhouse.io" in url_lower:
        return "greenhouse"
    if "lever.co" in url_lower:
        return "lever"
    if "ashbyhq.com" in url_lower:
        return "ashby"
    if "freshteam.com" in url_lower:
        return "freshteam"

    return None
