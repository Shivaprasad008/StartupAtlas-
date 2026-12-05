import os
import sys
import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models.location_coverage import StateSyncCoverage
from app.services.adzuna_sync_service import AdzunaSyncService, SEARCH_LOCATIONS
from app.utils.location_registry import ALL_INDIAN_REGIONS


Base.metadata.create_all(bind=engine)


def test_all_36_states_and_uts_registered():
    assert len(ALL_INDIAN_REGIONS) == 36
    assert len(SEARCH_LOCATIONS) == 36
    assert "Telangana" in ALL_INDIAN_REGIONS
    assert "Delhi" in ALL_INDIAN_REGIONS
    assert "Ladakh" in ALL_INDIAN_REGIONS
    assert "Puducherry" in ALL_INDIAN_REGIONS

    db = SessionLocal()
    try:
        svc = AdzunaSyncService(db)
        rows = svc.ensure_all_36_coverage_rows()
        assert len(rows) == 36
    finally:
        db.close()


@pytest.mark.asyncio
async def test_state_sync_handles_results_zero_results_and_failed_queries():
    db = SessionLocal()
    try:
        svc = AdzunaSyncService(db)
        svc.ensure_all_36_coverage_rows()

        async def mock_fetch_zero(what="developer", where=None, page=1, results_per_page=20, max_retries=3):
            return {"results": [], "total": 0, "page": page, "error": None, "status_code": 200}

        svc.collector.fetch_jobs = mock_fetch_zero  # type: ignore
        res_zero = await svc.run_state_sync("Goa", keywords=["Python Developer"], include_hub_cities=False)
        assert res_zero["sync_status"] == "zero_results"
        assert res_zero["created"] == 0

        async def mock_fetch_error(what="developer", where=None, page=1, results_per_page=20, max_retries=3):
            return {"results": [], "total": 0, "page": page, "error": "401 Unauthorized", "status_code": 401}

        svc.collector.fetch_jobs = mock_fetch_error  # type: ignore
        res_fail = await svc.run_state_sync("Assam", keywords=["Python Developer"], include_hub_cities=False)
        assert res_fail["sync_status"] == "failed"
    finally:
        db.rollback()
        db.close()
