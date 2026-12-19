from typing import Dict

VERIFICATION_CATEGORIES: Dict[str, Dict[str, str]] = {
    "dpiit_recognized": {
        "key": "dpiit_recognized",
        "label": "DPIIT Recognized",
        "description": "Recognised by Department for Promotion of Industry and Internal Trade (DPIIT).",
    },
    "state_gov_recognized": {
        "key": "state_gov_recognized",
        "label": "State Govt Recognized",
        "description": "Listed on an official state or UT startup mission portal.",
    },
    "incubator_backed": {
        "key": "incubator_backed",
        "label": "Govt Incubator / Accelerator",
        "description": "Verified portfolio member of a government-supported hub such as T-Hub, WE Hub, or KSUM.",
    },
    "verified_official_startup": {
        "key": "verified_official_startup",
        "label": "Verified Official Startup",
        "description": "Official domain, corporate identity, and careers portal verified by StartupAtlas.",
    },
    "company_submitted_pending": {
        "key": "company_submitted_pending",
        "label": "Pending Verification",
        "description": "Submitted by company or founder; awaiting source verification.",
    },
    "unverified_public_lead": {
        "key": "unverified_public_lead",
        "label": "Unverified Public Lead",
        "description": "Discovered from public ecosystem directories; formal verification pending.",
    },
    "inactive_or_closed": {
        "key": "inactive_or_closed",
        "label": "Inactive / Closed",
        "description": "Company appears dormant, acquired, or no longer operating.",
    },
}

VERIFIED_CATEGORY_KEYS = {
    "verified",
    "dpiit_recognized",
    "state_gov_recognized",
    "incubator_backed",
    "verified_official_startup",
}
