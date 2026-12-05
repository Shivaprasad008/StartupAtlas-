import os
import sys
import asyncio

# Ensure backend package is in path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend")))

from app.db.session import SessionLocal
from app.services.verification_service import VerificationService
from app.models.job import Job

async def main():
    print("Running job link verification and freshness check...")
    db = SessionLocal()
    try:
        service = VerificationService(db)
        
        # Mark stale records
        stale_count = service.mark_stale_records(days=30)
        print(f"Checked stale records: {stale_count} records flagged as low confidence.")

        # Check sample jobs
        jobs = db.query(Job).filter(Job.status == "open").limit(5).all()
        print(f"Verifying {len(jobs)} active jobs URLs...")
        for j in jobs:
            if j.application_url:
                print(f"Checking {j.title} at {j.company.name}...")
                await service.verify_job_url(j.id)
        
        print("Data verification complete.")
    finally:
        db.close()

if __name__ == "__main__":
    asyncio.run(main())
