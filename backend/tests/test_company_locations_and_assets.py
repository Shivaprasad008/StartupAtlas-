import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.db.session import SessionLocal
from app.models.company import Company
from app.models.company_locations import CompanyOfficeLocation, JobLocation
from app.services.company_location_service import CompanyLocationService


def test_company_and_job_locations_separated_and_assets_unique():
    db = SessionLocal()
    try:
        loc_res = CompanyLocationService.sync_all_company_and_job_locations(db)
        assert loc_res["total_companies"] >= 28
        assert loc_res["verified_headquarters"] >= 28
        assert loc_res["geocoding_failures"] == 0

        offices = db.query(CompanyOfficeLocation).all()
        job_locs = db.query(JobLocation).all()
        assert len(offices) >= 28
        assert len(job_locs) >= 200

        # Every company has a unique illustration file & official logo URL
        companies = db.query(Company).filter(Company.deleted_at.is_(None)).all()
        illus_urls = {c.company_illustration_url for c in companies if c.company_illustration_url}
        assert len(illus_urls) == len(companies)
        for c in companies:
            if c.website_url:
                assert c.logo_url is not None
            assert c.company_illustration_url is not None
    finally:
        db.close()
