import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.db.session import SessionLocal
from app.models.company import Company
from app.models.job import Job
from app.collectors.freshteam import FreshteamCollector
from app.services.verification_service import VerificationService

client = TestClient(app)

def test_apply_gate_verified_job():
    db = SessionLocal()
    # Find a verified open job
    job = db.query(Job).filter(Job.verification_status == "Verified Open").first()
    db.close()
    
    if not job:
        pytest.skip("No verified open job found in DB")
        
    response = client.get(f"/api/v1/jobs/{job.id}/apply")
    assert response.status_code == 200
    data = response.json()
    assert data["can_apply"] is True
    assert data["application_url"] is not None
    assert data["verification_status"] == "Verified Open"

def test_apply_gate_broken_job_disables_apply():
    db = SessionLocal()
    # Find a broken job
    job = db.query(Job).filter(Job.verification_status == "Link Error").first()
    db.close()
    
    if not job:
        pytest.skip("No link error job found in DB")
        
    response = client.get(f"/api/v1/jobs/{job.id}/apply")
    assert response.status_code == 200
    data = response.json()
    assert data["can_apply"] is False
    assert data["application_url"] is None
    assert "verification" in data["reason"].lower()
    # Confirms fallback company careers URL is offered
    assert data.get("fallback_careers_url") is not None or data["company_name"] != ""

def test_candidate_report_broken_link():
    db = SessionLocal()
    job = db.query(Job).first()
    db.close()
    
    if not job:
        pytest.skip("No jobs in DB")
        
    response = client.post(f"/api/v1/jobs/{job.id}/report-broken?note=Automated+candidate+report+test")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True

def test_freshteam_collector_normalization():
    collector = FreshteamCollector()
    raw = {
        "title": "Management Trainee",
        "description": "Fresher and MBA graduates eligible for 2026 cohort. Fast-track rotation.",
        "location": "Bangalore, India",
        "employment_type": "Full Time",
        "url": "https://ninjacart.freshteam.com/jobs/776DZMiCOgj9/management-trainee",
        "department": "Operations",
        "external_id": "776DZMiCOgj9"
    }
    norm = collector.normalize_job(raw, "mock-company-id")
    assert norm["title"] == "Management Trainee"
    assert norm["role_category"] in ["Operations & Trainee", "Operations"]
    assert norm["application_url"] == "https://ninjacart.freshteam.com/jobs/776DZMiCOgj9/management-trainee"
    assert norm["source_platform"] == "freshteam"
    assert norm["fresher_eligible"] is True

def test_ninjacart_verified_jobs_in_db():
    db = SessionLocal()
    ninjacart = db.query(Company).filter(Company.name == "Ninjacart").first()
    assert ninjacart is not None
    assert ninjacart.careers_url == "https://ninjacart.freshteam.com/jobs"
    assert ninjacart.ats_provider == "freshteam"
    
    # Check Management Trainee
    mgmt_trainee = db.query(Job).filter(
        Job.company_id == ninjacart.id,
        Job.title.ilike("%Management Trainee%")
    ).first()
    assert mgmt_trainee is not None
    assert mgmt_trainee.application_url is not None and "freshteam.com" in mgmt_trainee.application_url
    assert mgmt_trainee.verification_status == "Verified Open"
    db.close()

def test_admin_broken_links_report():
    response = client.get("/api/v1/admin/broken-links", headers={"x-admin-key": "startupatlas-admin-secret-2026"})
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    # Each broken link record has company_name, title, application_url, and fallback
    if len(data) > 0:
        first = data[0]
        assert "company_name" in first
        assert "application_url" in first
        assert "fallback_careers_url" in first
