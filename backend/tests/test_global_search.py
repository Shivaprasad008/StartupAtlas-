import os
import sys

from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.main import app

client = TestClient(app)


def test_unified_search_city_hyderabad():
    res = client.get("/api/v1/search?q=Hyderabad&limit=10")
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["query"] == "Hyderabad"
    assert data["total_companies"] > 0
    assert data["total_locations"] > 0
    assert any((l.get("city") or "").lower() == "hyderabad" for l in data["locations"])


def test_unified_search_company_groww():
    res = client.get("/api/v1/search?q=Groww&limit=10")
    assert res.status_code == 200, res.text
    data = res.json()
    assert any("groww" in c["name"].lower() for c in data["companies"])
    assert data["total_jobs"] > 0


def test_unified_search_skill_and_multi_token():
    py = client.get("/api/v1/search?q=Python&limit=10")
    assert py.status_code == 200, py.text
    assert "jobs" in py.json()

    ai_fresher = client.get("/api/v1/search?q=AI%20fresher&limit=10")
    assert ai_fresher.status_code == 200, ai_fresher.text
    for j in ai_fresher.json()["jobs"]:
        assert j["fresher_eligible"] is True or (j["experience_min"] == 0)

    blr_fin = client.get("/api/v1/search?q=Bengaluru%20fintech&limit=10")
    assert blr_fin.status_code == 200, blr_fin.text
    assert "companies" in blr_fin.json()


def test_unified_search_empty_query_rejected_and_pagination():
    empty = client.get("/api/v1/search?q=")
    assert empty.status_code == 422

    paged = client.get("/api/v1/search?q=Bengaluru&page=2&limit=5")
    assert paged.status_code == 200, paged.text
    assert paged.json()["page"] == 2
    assert paged.json()["limit"] == 5
