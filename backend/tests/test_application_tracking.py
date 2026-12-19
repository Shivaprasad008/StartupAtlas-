import os
import sys
import uuid

from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.config import settings
from app.db.session import SessionLocal
from app.main import app
from app.models.job import Job
from app.models.resume import CandidateProfile
from app.models.user import User

client = TestClient(app)


def _create_user_headers(with_confirmed_profile: bool = True):
    email = f"tracker_{uuid.uuid4().hex[:8]}@example.com"
    res = client.post(
        "/api/v1/auth/register",
        json={"name": "Tracker Candidate", "email": email, "password": "StrongPassword123!"},
    )
    assert res.status_code in (200, 201), res.text
    if with_confirmed_profile:
        db = SessionLocal()
        try:
            user = db.query(User).filter(User.email == email).first()
            assert user is not None
            db.add(
                CandidateProfile(
                    user_id=user.id,
                    full_name="Tracker Candidate",
                    email=email,
                    skills_json='{"languages": ["Python", "SQL"], "frameworks": ["FastAPI"], "tools": [], "technical_skills": []}',
                    experience_years=1.0,
                    experience_level="junior",
                    is_confirmed=True,
                )
            )
            db.commit()
        finally:
            db.close()
    return {"Authorization": f"Bearer {res.json()['access_token']}"}, email


def _get_open_job_id() -> str:
    db = SessionLocal()
    try:
        job = db.query(Job).filter(Job.deleted_at.is_(None), Job.status == "open").first()
        assert job is not None
        return job.id
    finally:
        db.close()


def test_full_application_tracking_lifecycle_and_notifications():
    headers, _ = _create_user_headers()
    other_headers, _ = _create_user_headers()
    job_id = _get_open_job_id()

    # 1. Prepare application
    prep = client.post("/api/v1/applications/prepare", headers=headers, json={"job_id": job_id})
    assert prep.status_code == 200, prep.text
    app_id = prep.json()["id"]

    # 2. Other user cannot access
    other_get = client.get(f"/api/v1/applications/{app_id}", headers=other_headers)
    assert other_get.status_code == 404

    # 3. Candidate cannot self-approve employer status
    forbidden = client.post(
        f"/api/v1/applications/{app_id}/employer-status",
        headers=headers,
        json={"new_status": "selected"},
    )
    assert forbidden.status_code == 403

    # 4. Candidate confirms external submission, then reverts, then re-confirms
    conf1 = client.post(
        f"/api/v1/applications/{app_id}/confirm-external",
        headers=headers,
        json={"submitted": True},
    )
    assert conf1.status_code == 200, conf1.text
    assert conf1.json()["application_status"] == "application_submitted"

    revert = client.post(
        f"/api/v1/applications/{app_id}/confirm-external",
        headers=headers,
        json={"submitted": False},
    )
    assert revert.status_code == 200
    assert revert.json()["application_status"] == "ready_to_apply"

    conf2 = client.post(
        f"/api/v1/applications/{app_id}/confirm-external",
        headers=headers,
        json={"submitted": True},
    )
    assert conf2.status_code == 200
    assert conf2.json()["application_status"] == "application_submitted"

    # 5. Admin transitions: under_review -> shortlisted -> interview_scheduled -> offer_received
    admin_hdrs = {"x-admin-key": settings.ADMIN_API_KEY}
    for st, extra in [
        ("under_review", {"notes": "Recruiter reviewing profile"}),
        ("shortlisted", {"notes": "Shortlisted for technical round"}),
        ("interview_scheduled", {"interview_date": "2026-12-28 11:00 AM IST"}),
        ("offer_received", {"evidence_ref": "OFFER-2026-01"}),
    ]:
        upd = client.post(
            f"/api/v1/applications/{app_id}/employer-status",
            headers=admin_hdrs,
            json={"new_status": st, **extra},
        )
        assert upd.status_code == 200, upd.text
        assert upd.json()["application_status"] == st

    # 6. Duplicate status update is idempotent and does not duplicate notifications
    before_notifs = client.get("/api/v1/applications/notifications/feed", headers=headers).json()["total"]
    dup = client.post(
        f"/api/v1/applications/{app_id}/employer-status",
        headers=admin_hdrs,
        json={"new_status": "offer_received"},
    )
    assert dup.status_code == 200
    after_notifs = client.get("/api/v1/applications/notifications/feed", headers=headers).json()["total"]
    assert after_notifs == before_notifs

    # 7. Timeline & dashboard counts
    timeline = client.get(f"/api/v1/applications/{app_id}/timeline", headers=headers)
    assert timeline.status_code == 200
    statuses = [e["new_status"] for e in timeline.json()]
    assert "under_review" in statuses
    assert "shortlisted" in statuses
    assert "interview_scheduled" in statuses
    assert "offer_received" in statuses

    dash = client.get("/api/v1/applications", headers=headers).json()
    assert dash["total_applications"] >= 1
    assert dash["offer_count"] >= 1
    assert dash["unread_notifications_count"] >= 1

    # 8. Mark all notifications read
    read_all = client.post("/api/v1/applications/notifications/read-all", headers=headers)
    assert read_all.status_code == 200
    feed_after = client.get("/api/v1/applications/notifications/feed", headers=headers).json()
    assert feed_after["unread_count"] == 0


def test_ats_webhook_requires_secret_and_updates_status():
    headers, _ = _create_user_headers()
    job_id = _get_open_job_id()
    prep = client.post("/api/v1/applications/prepare", headers=headers, json={"job_id": job_id})
    app_id = prep.json()["id"]
    client.post(f"/api/v1/applications/{app_id}/confirm-external", headers=headers, json={"submitted": True})

    bad_hook = client.post(
        "/api/v1/applications/webhooks/ats",
        headers={"x-webhook-secret": "wrong-secret"},
        json={"application_id": app_id, "new_status": "employer_viewed"},
    )
    assert bad_hook.status_code == 403

    secret = settings.ATS_WEBHOOK_SECRET or settings.ADMIN_API_KEY
    ok_hook = client.post(
        "/api/v1/applications/webhooks/ats",
        headers={"x-webhook-secret": secret},
        json={"application_id": app_id, "new_status": "employer_viewed", "evidence_ref": "GH-EVT-99"},
    )
    assert ok_hook.status_code == 200, ok_hook.text
    assert ok_hook.json()["new_status"] == "employer_viewed"
