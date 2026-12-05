from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"

def test_list_companies():
    response = client.get("/api/v1/companies")
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert "pagination" in data

def test_list_jobs():
    response = client.get("/api/v1/jobs")
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert "pagination" in data

def test_stats():
    response = client.get("/api/v1/stats")
    assert response.status_code == 200
    data = response.json()
    assert "total_companies" in data
    assert "total_jobs" in data

def test_admin_unauthorized():
    response = client.post("/api/v1/admin/companies", json={"name": "Test"})
    assert response.status_code == 401
