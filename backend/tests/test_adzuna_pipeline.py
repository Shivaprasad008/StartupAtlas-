import pytest
from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch, MagicMock

from app.collectors.adzuna import AdzunaCollector
from app.services.adzuna_sync_service import AdzunaSyncService
from app.workers.scheduler import seconds_until_next_ist_hour
from app.models.job import Job
from app.models.company import Company
from app.db.session import SessionLocal

# Sample official Adzuna response payload for testing
SAMPLE_ADZUNA_JOB = {
    "id": "adzuna_99001",
    "title": "Full Stack Python Engineer (Fresher / Trainee)",
    "description": "Fast-growing startup hiring graduate fresher with Python and React skills. 0-1 years experience required. Work from office at our Koramangala hub.",
    "company": {"display_name": "NexusAI Technologies"},
    "location": {
        "display_name": "Bengaluru, Karnataka",
        "area": ["India", "Karnataka", "Bangalore Urban", "Bengaluru"]
    },
    "category": {"label": "IT Jobs", "tag": "it-jobs"},
    "contract_type": "permanent",
    "contract_time": "full_time",
    "salary_min": 600000,
    "salary_max": 900000,
    "created": "2026-03-20T10:00:00Z",
    "redirect_url": "https://www.adzuna.in/land/ad/adzuna_99001?se=abc123xyz",
    "latitude": 12.9352,
    "longitude": 77.6245
}

SAMPLE_ADZUNA_REMOTE_JOB = {
    "id": "adzuna_99002",
    "title": "Senior AI Infrastructure Engineer",
    "description": "Looking for 5+ years of experience in distributed systems. 100% remote anywhere in India.",
    "company": {"display_name": "CloudScale India"},
    "location": {
        "display_name": "India",
        "area": ["India"]
    },
    "category": {"label": "IT Jobs", "tag": "it-jobs"},
    "contract_type": "permanent",
    "contract_time": "full_time",
    "salary_min": 2500000,
    "salary_max": 3500000,
    "created": "2026-03-21T10:00:00Z",
    "redirect_url": "https://www.adzuna.in/land/ad/adzuna_99002?se=abc123xyz",
    "latitude": 20.5937,
    "longitude": 78.9629
}

def test_adzuna_normalization():
    collector = AdzunaCollector()
    norm = collector.normalize_job(SAMPLE_ADZUNA_JOB, company_id="test_company_id")

    assert norm["external_job_id"] == "adzuna_99001"
    assert norm["source_platform"] == "adzuna"
    assert "Full Stack Python Engineer" in norm["title"]
    assert norm["city"] == "Bengaluru"
    assert norm["state"] == "Karnataka"
    assert norm["salary_min"] == 600000
    assert norm["salary_max"] == 900000
    assert norm["application_url"].startswith("https://www.adzuna.in")
    assert norm["fresher_eligible"] is True
    assert norm["experience_label"] == "0–1 years"
    assert norm["work_mode"] == "onsite"

def test_work_mode_classification():
    collector = AdzunaCollector()

    # Onsite
    assert collector._classify_work_mode("Software Engineer", "Must work from office in Pune", "Pune") == "onsite"
    # Remote
    assert collector._classify_work_mode("Backend Developer", "100% remote role anywhere", "India") == "remote"
    # Hybrid
    assert collector._classify_work_mode("Product Manager", "Flexible hybrid policy (2 days office)", "Mumbai") == "hybrid"
    # Unspecified (Must NOT assume onsite simply because city is given)
    assert collector._classify_work_mode("Data Analyst", "Join our growing data team.", "Hyderabad") == "not_specified"

def test_experience_classification():
    collector = AdzunaCollector()

    # Fresher
    _, _, label, is_fresher, _ = collector._classify_experience("Graduate Trainee", "Open for batch of 2025")
    assert is_fresher is True
    assert label == "0–1 years"

    # 1-3 years
    mi, ma, label, is_fresher, _ = collector._classify_experience("Frontend Engineer", "Candidate needs 1 to 3 years experience")
    assert mi == 1 and ma == 3
    assert label == "1–3 years"
    assert is_fresher is False

    # 3-5 years
    mi, ma, label, _, _ = collector._classify_experience("Senior Developer", "At least 4 years of experience required")
    assert label == "3–5 years"

    # 5-10 years
    mi, ma, label, _, _ = collector._classify_experience("Tech Lead", "Requires 7+ years of experience")
    assert label == "5–10 years"

def test_initial_import_and_repeated_sync_idempotency():
    db = SessionLocal()
    service = AdzunaSyncService(db)
    source = service.get_or_create_adzuna_source()
    company = service.get_or_create_company("NexusAI Technologies", "Bengaluru", "Karnataka")

    norm = service.collector.normalize_job(SAMPLE_ADZUNA_JOB, company.id)

    # First sync: create
    created, updated = service.upsert_adzuna_job(norm, company, source.id)
    db.commit()
    assert created is True
    assert updated is False

    # Second sync: update (idempotent, no duplicates)
    norm["salary_max"] = 950000
    created2, updated2 = service.upsert_adzuna_job(norm, company, source.id)
    db.commit()
    assert created2 is False
    assert updated2 is True

    # Verify record in DB
    job = db.query(Job).filter(Job.external_job_id == "adzuna_99001").first()
    assert job is not None
    assert job is not None
    assert job.salary_max == 950000
    assert job.lifecycle_status == "live"
    assert job.consecutive_missing_syncs == 0

    # Cleanup
    db.delete(job)
    db.commit()
    db.close()

def test_rule_a_confirmed_expired():
    db = SessionLocal()
    service = AdzunaSyncService(db)
    source = service.get_or_create_adzuna_source()
    company = service.get_or_create_company("NexusAI Technologies", "Bengaluru", "Karnataka")

    norm = service.collector.normalize_job(SAMPLE_ADZUNA_JOB, company.id)
    service.upsert_adzuna_job(norm, company, source.id)
    db.commit()

    job = db.query(Job).filter(Job.external_job_id == "adzuna_99001").first()
    assert job is not None
    assert job is not None

    # Apply Rule A: confirmed expired
    service.mark_job_confirmed_expired(job.id, reason="confirmed_closed")
    db.refresh(job)

    assert job.lifecycle_status == "expired"
    assert job.status == "closed"
    assert job.expiration_reason == "confirmed_closed"
    assert job.expired_at is not None

    # Cleanup
    db.delete(job)
    db.commit()
    db.close()

def test_rule_b_missing_two_consecutive_syncs():
    db = SessionLocal()
    service = AdzunaSyncService(db)
    source = service.get_or_create_adzuna_source()
    company = service.get_or_create_company("NexusAI Technologies", "Bengaluru", "Karnataka")

    norm = service.collector.normalize_job(SAMPLE_ADZUNA_JOB, company.id)
    service.upsert_adzuna_job(norm, company, source.id)
    db.commit()

    job = db.query(Job).filter(Job.external_job_id == "adzuna_99001").first()
    assert job is not None
    assert job is not None
    assert job.consecutive_missing_syncs == 0

    # Sync 1: job is missing from seen set -> consecutive_missing_syncs = 1 (remains live)
    service.reconcile_missing_jobs(seen_external_ids={"different_id"}, search_completed=True)
    db.refresh(job)
    assert job.consecutive_missing_syncs == 1
    assert job.lifecycle_status == "live"

    # Sync 2: job is missing again -> consecutive_missing_syncs = 2 -> marked stale and closed
    service.reconcile_missing_jobs(seen_external_ids={"different_id"}, search_completed=True)
    db.refresh(job)
    assert job.consecutive_missing_syncs == 2
    assert job.lifecycle_status == "stale"
    assert job.status == "closed"
    assert job.expiration_reason == "missing_consecutive_syncs"

    # Cleanup
    db.delete(job)
    db.commit()
    db.close()

def test_rule_c_failed_query_preserves_jobs():
    db = SessionLocal()
    service = AdzunaSyncService(db)
    source = service.get_or_create_adzuna_source()
    company = service.get_or_create_company("NexusAI Technologies", "Bengaluru", "Karnataka")

    norm = service.collector.normalize_job(SAMPLE_ADZUNA_JOB, company.id)
    service.upsert_adzuna_job(norm, company, source.id)
    db.commit()

    job = db.query(Job).filter(Job.external_job_id == "adzuna_99001").first()
    assert job is not None

    # Rule C: If search did NOT complete (search_completed=False), reconciliation must not run!
    expired = service.reconcile_missing_jobs(seen_external_ids=set(), search_completed=False)
    db.refresh(job)

    assert expired == 0
    assert job.consecutive_missing_syncs == 0
    assert job.lifecycle_status == "live"
    assert job.status == "open"

    # Cleanup
    db.delete(job)
    db.commit()
    db.close()

def test_scheduler_seconds_until_next_ist_hour():
    # Should always return a positive number of seconds
    sec = seconds_until_next_ist_hour(target_hour=3, target_minute=0)
    assert isinstance(sec, float)
    assert sec > 0
    assert sec <= 86400  # Less than or equal to 24 hours
