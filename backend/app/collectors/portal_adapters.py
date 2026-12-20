from dataclasses import dataclass
from typing import Any, Dict, List, Optional


@dataclass(frozen=True)
class SourceConnectorSpec:
    key: str
    name: str
    source_type: str  # ats_api, aggregator_api, job_portal, career_page
    access_method: str
    base_url: str
    requires_credentials: bool
    permission_status: str  # active_public_api, requires_api_key, requires_partner_api
    default_enabled: bool
    terms_notes: str


SOURCE_CONNECTOR_SPECS: List[SourceConnectorSpec] = [
    # A. Official ATS & Career Pages (Active)
    SourceConnectorSpec(
        key="greenhouse",
        name="Greenhouse Job Board API",
        source_type="ats_api",
        access_method="public_ats_api",
        base_url="https://boards-api.greenhouse.io/v1/boards",
        requires_credentials=False,
        permission_status="active_public_api",
        default_enabled=True,
        terms_notes="Official public Greenhouse job board API.",
    ),
    SourceConnectorSpec(
        key="lever",
        name="Lever Postings API",
        source_type="ats_api",
        access_method="public_ats_api",
        base_url="https://api.lever.co/v0/postings",
        requires_credentials=False,
        permission_status="active_public_api",
        default_enabled=True,
        terms_notes="Official public Lever postings API.",
    ),
    SourceConnectorSpec(
        key="ashby",
        name="Ashby Job Board API",
        source_type="ats_api",
        access_method="public_ats_api",
        base_url="https://api.ashbyhq.com/posting-api/job-board",
        requires_credentials=False,
        permission_status="active_public_api",
        default_enabled=True,
        terms_notes="Official public Ashby job board API.",
    ),
    SourceConnectorSpec(
        key="smartrecruiters",
        name="SmartRecruiters API",
        source_type="ats_api",
        access_method="public_ats_api",
        base_url="https://api.smartrecruiters.com/v1/companies",
        requires_credentials=False,
        permission_status="active_public_api",
        default_enabled=True,
        terms_notes="Official public SmartRecruiters postings API.",
    ),
    SourceConnectorSpec(
        key="workable",
        name="Workable Jobs API",
        source_type="ats_api",
        access_method="public_ats_api",
        base_url="https://apply.workable.com/api/v3/accounts",
        requires_credentials=False,
        permission_status="active_public_api",
        default_enabled=True,
        terms_notes="Official public Workable jobs endpoint.",
    ),
    SourceConnectorSpec(
        key="freshteam",
        name="Freshteam Careers Portal",
        source_type="ats_api",
        access_method="public_ats_api",
        base_url="https://*.freshteam.com/jobs",
        requires_credentials=False,
        permission_status="active_public_api",
        default_enabled=True,
        terms_notes="Public Freshteam careers portal listings.",
    ),
    SourceConnectorSpec(
        key="zoho_recruit",
        name="Zoho Recruit Careers API",
        source_type="ats_api",
        access_method="public_ats_api",
        base_url="https://*.zohorecruit.in/recruit/v2/public/Job_Openings",
        requires_credentials=False,
        permission_status="active_public_api",
        default_enabled=True,
        terms_notes="Public Zoho Recruit career portal endpoint.",
    ),
    SourceConnectorSpec(
        key="workday",
        name="Workday Public Career Portals",
        source_type="ats_api",
        access_method="permitted_career_feed",
        base_url="https://*.myworkdayjobs.com",
        requires_credentials=True,
        permission_status="requires_partner_api",
        default_enabled=False,
        terms_notes="Enabled only for explicitly permitted company Workday career feeds.",
    ),
    # B. Job Aggregator APIs
    SourceConnectorSpec(
        key="adzuna",
        name="Adzuna Job Search API",
        source_type="aggregator_api",
        access_method="official_api",
        base_url="https://api.adzuna.com/v1/api/jobs/in/search",
        requires_credentials=True,
        permission_status="requires_api_key",
        default_enabled=True,
        terms_notes="Official Adzuna API with startup-only company filtering.",
    ),
    SourceConnectorSpec(
        key="jooble",
        name="Jooble Job Search API",
        source_type="aggregator_api",
        access_method="official_api",
        base_url="https://jooble.org/api",
        requires_credentials=True,
        permission_status="requires_api_key",
        default_enabled=True,
        terms_notes="Official Jooble REST search API; requires JOOBLE_API_KEY.",
    ),
    # C. Indian & International Job Portals (Disabled until authorized partner feed/API)
    SourceConnectorSpec(
        key="naukri",
        name="Naukri Partner Feed",
        source_type="job_portal",
        access_method="partner_api",
        base_url="https://www.naukri.com",
        requires_credentials=True,
        permission_status="requires_partner_api",
        default_enabled=False,
        terms_notes="Requires Naukri partner API key and commercial agreement; no unauthorized scraping.",
    ),
    SourceConnectorSpec(
        key="indeed",
        name="Indeed Licensed Feed",
        source_type="job_portal",
        access_method="licensed_feed",
        base_url="https://in.indeed.com",
        requires_credentials=True,
        permission_status="requires_partner_api",
        default_enabled=False,
        terms_notes="Indeed restricts automated scraping; enabled only with written API/feed authorization.",
    ),
    SourceConnectorSpec(
        key="foundit",
        name="Foundit Partner Feed",
        source_type="job_portal",
        access_method="partner_api",
        base_url="https://www.foundit.in",
        requires_credentials=True,
        permission_status="requires_partner_api",
        default_enabled=False,
        terms_notes="Requires authorized Foundit partner feed credentials.",
    ),
    SourceConnectorSpec(
        key="shine",
        name="Shine Partner Feed",
        source_type="job_portal",
        access_method="partner_api",
        base_url="https://www.shine.com",
        requires_credentials=True,
        permission_status="requires_partner_api",
        default_enabled=False,
        terms_notes="Requires authorized Shine syndication feed.",
    ),
    SourceConnectorSpec(
        key="apna",
        name="Apna Partner Feed",
        source_type="job_portal",
        access_method="partner_api",
        base_url="https://apna.co",
        requires_credentials=True,
        permission_status="requires_partner_api",
        default_enabled=False,
        terms_notes="Requires authorized Apna partner feed.",
    ),
    SourceConnectorSpec(
        key="internshala",
        name="Internshala Partner Feed",
        source_type="job_portal",
        access_method="partner_api",
        base_url="https://internshala.com",
        requires_credentials=True,
        permission_status="requires_partner_api",
        default_enabled=False,
        terms_notes="Requires authorized Internshala partnership/feed.",
    ),
    SourceConnectorSpec(
        key="unstop",
        name="Unstop Partner Feed",
        source_type="job_portal",
        access_method="partner_api",
        base_url="https://unstop.com",
        requires_credentials=True,
        permission_status="requires_partner_api",
        default_enabled=False,
        terms_notes="Requires authorized Unstop partnership/feed.",
    ),
    SourceConnectorSpec(
        key="cutshort",
        name="Cutshort Partner Feed",
        source_type="job_portal",
        access_method="partner_api",
        base_url="https://cutshort.io",
        requires_credentials=True,
        permission_status="requires_partner_api",
        default_enabled=False,
        terms_notes="Requires authorized Cutshort partner API.",
    ),
    SourceConnectorSpec(
        key="instahyre",
        name="Instahyre Partner Feed",
        source_type="job_portal",
        access_method="partner_api",
        base_url="https://www.instahyre.com",
        requires_credentials=True,
        permission_status="requires_partner_api",
        default_enabled=False,
        terms_notes="Requires authorized Instahyre partner API.",
    ),
    SourceConnectorSpec(
        key="hirist",
        name="Hirist Partner Feed",
        source_type="job_portal",
        access_method="partner_api",
        base_url="https://www.hirist.tech",
        requires_credentials=True,
        permission_status="requires_partner_api",
        default_enabled=False,
        terms_notes="Requires authorized Hirist partner API.",
    ),
    SourceConnectorSpec(
        key="iimjobs",
        name="IIMJobs Partner Feed",
        source_type="job_portal",
        access_method="partner_api",
        base_url="https://www.iimjobs.com",
        requires_credentials=True,
        permission_status="requires_partner_api",
        default_enabled=False,
        terms_notes="Requires authorized IIMJobs partner API.",
    ),
    SourceConnectorSpec(
        key="wellfound",
        name="Wellfound Partner Feed",
        source_type="job_portal",
        access_method="partner_api",
        base_url="https://wellfound.com",
        requires_credentials=True,
        permission_status="requires_partner_api",
        default_enabled=False,
        terms_notes="Requires authorized Wellfound API/feed access.",
    ),
]


def get_connector_spec(key_or_name: str) -> Optional[SourceConnectorSpec]:
    needle = (key_or_name or "").strip().lower()
    for spec in SOURCE_CONNECTOR_SPECS:
        if spec.key == needle or spec.name.lower() == needle:
            return spec
    return None


def is_portal_authorized(key: str, db_sync_status: Optional[str] = None) -> bool:
    """Restricted portals remain disabled unless explicitly authorized and configured."""
    spec = get_connector_spec(key)
    if not spec:
        return False
    if db_sync_status == "disabled":
        return False
    if spec.permission_status == "requires_partner_api":
        return False
    return spec.default_enabled
