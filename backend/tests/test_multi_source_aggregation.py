import os
import sys
import uuid

from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.collectors.jooble import JoobleCollector
from app.core.config import settings
from app.db.session import SessionLocal
from app.main import app
from app.models.company import Company
from app.models.job import Job
from app.services.multi_source_ingestion_service import MultiSourceIngestionService

client = TestClient(app)


def test_jooble_normalizer_and_disabled_without_key():
    collector = JoobleCollector(api_key="")
    assert collector.is_configured is False
    norm = collector.normalize_job(
        {
            "id": "jbl-500",
            "title": "Junior Python Developer",
            "company": "Test AI Startup",
            "location": "Bengaluru, Karnataka",
            "snippet": "Fresher Python backend role with FastAPI.",
            "link": "https://jooble.org/desc/500",
        }
    )
    assert norm["source_platform"] == "jooble"
    assert norm["city"] == "Bengaluru"
    assert norm["fresher_eligible"] is True


def test_restricted_portals_remain_disabled_and_registry_hides_secrets():
    headers = {"X-Admin-Key": settings.ADMIN_API_KEY}
    reg = client.get("/api/v1/admin/sources/registry", headers=headers)
    assert reg.status_code == 200, reg.text
    data = reg.json()
    keys = {c["key"]: c for c in data["connectors"]}
    assert "naukri" in keys and keys["naukri"]["is_enabled"] is False
    assert "indeed" in keys and keys["indeed"]["is_enabled"] is False
    assert "jooble" in keys and "api_key" not in keys["jooble"]

    forbid = client.post("/api/v1/admin/sources/naukri/toggle?enabled=true", headers=headers)
    assert forbid.status_code == 403


def test_multi_source_startup_filter_and_cross_source_deduplication():
    db = SessionLocal()
    tag = uuid.uuid4().hex[:8]
    verified_name = f"VerifiedTestStartup {tag}"
    lead_name = f"UnknownLeadStartup {tag}"
    try:
        comp = Company(
            slug=f"verified-test-{tag}",
            name=verified_name,
            city="Hyderabad",
            state="Telangana",
            verification_status="dpiit_recognized",
        )
        db.add(comp)
        db.commit()
        db.refresh(comp)

        batch = [
            # 1. Verified startup job from Jooble
            {
                "company_name": verified_name,
                "title": "Backend Engineer",
                "city": "Hyderabad",
                "state": "Telangana",
                "application_url": f"https://jooble.org/apply/{tag}",
                "source_platform": "jooble",
                "external_job_id": f"jbl_{tag}",
            },
            # 2. Same job discovered via Greenhouse official ATS -> deduped, prefers Greenhouse URL
            {
                "company_name": verified_name,
                "title": "Backend Engineer",
                "city": "Hyderabad",
                "state": "Telangana",
                "application_url": f"https://boards.greenhouse.io/test/jobs/{tag}",
                "source_platform": "greenhouse",
                "external_job_id": f"gh_{tag}",
            },
            # 3. General corporate non-startup -> excluded
            {
                "company_name": "Tata Consultancy Services",
                "title": "Java Support",
                "city": "Pune",
                "application_url": f"https://example.com/tcs/{tag}",
                "source_platform": "jooble",
                "external_job_id": f"tcs_{tag}",
            },
            # 4. Unknown company -> queued for admin review
            {
                "company_name": lead_name,
                "title": "Frontend Intern",
                "city": "Bengaluru",
                "application_url": f"https://example.com/lead/{tag}",
                "source_platform": "jooble",
                "external_job_id": f"lead_{tag}",
            },
        ]

        res = MultiSourceIngestionService.ingest_normalized_jobs(db, "jooble", batch)
        assert res["jobs_discovered"] == 4
        assert res["eligible_jobs_imported"] == 1
        assert res["duplicates_removed"] == 1
        assert res["non_startup_excluded"] == 1
        assert res["jobs_pending_company_review"] == 1

        canonical = db.query(Job).filter(Job.company_id == comp.id).first()
        assert canonical is not None
        assert canonical.source_platform == "greenhouse"
        assert "boards.greenhouse.io" in (canonical.application_url or "")

        # Clean up test records
        lead = db.query(Company).filter(Company.name == lead_name).first()
        if lead:
            db.delete(lead)
        db.delete(comp)
        db.commit()
    finally:
        db.close()
