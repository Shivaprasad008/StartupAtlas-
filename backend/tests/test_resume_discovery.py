import io
import os
import sys
import uuid

from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.main import app

client = TestClient(app)


def _register_and_login():
    email = f"discover_{uuid.uuid4().hex[:8]}@example.com"
    res = client.post(
        "/api/v1/auth/register",
        json={"name": "Discovery Candidate", "email": email, "password": "StrongPassword123!"},
    )
    assert res.status_code in (200, 201), res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_resume_discover_requires_auth():
    res = client.post(
        "/api/v1/resumes/discover",
        files={"file": ("resume.txt", b"Python FastAPI SQL Developer", "text/plain")},
    )
    assert res.status_code == 401


def test_resume_discover_rejects_empty_resume():
    headers = _register_and_login()
    res = client.post(
        "/api/v1/resumes/discover",
        headers=headers,
        files={"file": ("empty.txt", b"   ", "text/plain")},
    )
    assert res.status_code == 400


def test_resume_discover_and_profile_sync():
    headers = _register_and_login()
    resume_text = (
        "Ananya Sharma\n"
        "Bengaluru, Karnataka\n"
        "Skills: Python, FastAPI, Django, PostgreSQL, React, TypeScript, Docker, AWS\n"
        "Education: B.Tech in Computer Science, 2024\n"
        "Projects: Built a REST API platform using FastAPI and PostgreSQL\n"
        "Experience: Software Engineer Intern (6 months)\n"
    ).encode("utf-8")

    res = client.post(
        "/api/v1/resumes/discover",
        headers=headers,
        files={"file": ("ananya_resume.txt", resume_text, "text/plain")},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["resume"]["filename"] == "ananya_resume.txt"
    assert data["provisional"] is True
    assert "Python" in data["profile"]["skills"]["languages"]
    assert data["jobs_analyzed"] >= 1
    assert data["recommendations"]["total"] >= 1

    # Verify ranked order descending
    scores = [item["match_score"] for item in data["recommendations"]["items"]]
    assert scores == sorted(scores, reverse=True)

    # Re-discover using existing resume ID
    resume_id = data["resume"]["id"]
    res2 = client.post(f"/api/v1/resumes/{resume_id}/discover", headers=headers)
    assert res2.status_code == 200, res2.text
    assert res2.json()["resume"]["id"] == resume_id


def test_guest_resume_match_no_auth_and_no_db_write():
    from app.db.session import SessionLocal
    from app.models.resume import Resume

    db = SessionLocal()
    before_count = db.query(Resume).count()
    db.close()

    resume_text = (
        "Rahul Verma\n"
        "Hyderabad, Telangana\n"
        "Skills: Python, Django, SQL, REST API, Docker, AWS\n"
        "Education: B.Tech Computer Science\n"
        "Experience: 1 year Backend Developer\n"
    ).encode("utf-8")

    res = client.post(
        "/api/v1/ai/guest-resume-match",
        files={"file": ("rahul_resume.txt", resume_text, "text/plain")},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["is_guest"] is True
    assert data["provisional"] is True
    assert "Python" in data["profile"]["skills"]["languages"]
    assert data["jobs_analyzed"] >= 1
    assert data["recommendations"]["total"] >= 1

    db = SessionLocal()
    after_count = db.query(Resume).count()
    db.close()
    assert after_count == before_count


def test_guest_resume_match_rejects_oversized_and_invalid_files():
    oversized = b"a" * (5 * 1024 * 1024 + 10)
    res_big = client.post(
        "/api/v1/ai/guest-resume-match",
        files={"file": ("big.txt", oversized, "text/plain")},
    )
    assert res_big.status_code == 400

    res_bad_ext = client.post(
        "/api/v1/ai/guest-resume-match",
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
    )
    assert res_bad_ext.status_code == 400
