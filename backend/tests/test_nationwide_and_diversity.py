import os
import sys

from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.collectors.zoho_recruit import ZohoRecruitCollector
from app.main import app

client = TestClient(app)


def test_stats_definitions_and_dpiit_benchmark():
    res = client.get("/api/v1/stats")
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["india_dpiit_recognized_startups"] == 262000
    assert data["dpiit_count_as_of"] == "2026-11-09"
    assert "pib.gov.in" in data["dpiit_source_url"]
    assert data["dpiit_national_benchmark"] == 262000
    assert "total_open_jobs" in data
    assert "verified_open_jobs" in data
    assert "companies_hiring" in data
    assert "companies_with_careers_pages" in data
    assert "states_covered" in data
    assert "metric_definitions" in data
    assert "companies_hiring" in data["metric_definitions"]
    assert data["companies_hiring"] <= data["total_companies"]
    assert data["verified_open_jobs"] <= data["total_open_jobs"]


def test_featured_jobs_diversity_constraints():
    res = client.get("/api/v1/jobs/featured?limit=12&max_per_company=2")
    assert res.status_code == 200, res.text
    payload = res.json()
    items = payload["items"]
    assert len(items) <= 12

    company_counts = {}
    for idx, item in enumerate(items):
        cid = item["company"]["id"]
        company_counts[cid] = company_counts.get(cid, 0) + 1
        assert company_counts[cid] <= 2
        if idx > 0 and payload["distinct_companies"] > 1:
            assert items[idx - 1]["company"]["id"] != cid

    assert payload["distinct_companies"] == len(company_counts)


def test_all_36_states_and_uts_benchmarks():
    res = client.get("/api/v1/locations/dpiit-benchmarks")
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["total_states_and_uts"] == 36
    assert len(data["regions"]) == 36


def test_zoho_recruit_normalizer():
    collector = ZohoRecruitCollector()
    normalized = collector.normalize_job(
        {
            "id": "zr-101",
            "Job_Opening_Name": "Junior Python Backend Developer",
            "Job_Description": "<p>Build FastAPI services with PostgreSQL. 0-1 years experience.</p>",
            "City": "Hyderabad",
            "State": "Telangana",
            "Job_Opening_URL": "https://example.zohorecruit.in/jobs/Careers/101",
        },
        company_id="comp-1",
    )
    assert normalized["source_platform"] == "zoho_recruit"
    assert normalized["city"] == "Hyderabad"
    assert normalized["state"] == "Telangana"
    assert normalized["fresher_eligible"] is True
    assert normalized["verification_status"] == "Verified Open"
