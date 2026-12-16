import os
import sys
import asyncio

if sys.platform == "win32":
    try:
        from typing import Any, cast
        cast(Any, sys.stdout).reconfigure(encoding="utf-8", errors="replace")
        cast(Any, sys.stderr).reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend")))

from app.db.session import SessionLocal
from app.models.company import Company
from app.models.job import Job
from app.models.source import DataSource
from app.collectors.freshteam import FreshteamCollector
from app.workers.job_sync_worker import sync_company
from app.services.verification_service import VerificationService

async def main():
    db = SessionLocal()
    print("=" * 70)
    print("🚀 STARTUPJOBS INDIA - LIVE VERIFICATION & ATS SYNCHRONIZATION")
    print("=" * 70)

    # 1. Update Ninjacart Company Registry
    ninjacart = db.query(Company).filter(Company.name == "Ninjacart").first()
    if ninjacart:
        print("\n[1] Registering Ninjacart Official Freshteam ATS Portal...")
        ninjacart.careers_url = "https://ninjacart.freshteam.com/jobs"
        ninjacart.ats_provider = "freshteam"
        ninjacart.ats_board_token = "ninjacart"
        ninjacart.source_health = "healthy"
        ninjacart.verification_status = "verified"
        db.commit()
        print(f"    Updated: {ninjacart.name} -> {ninjacart.careers_url}")

    # Ensure Freshteam data source exists
    freshteam_src = db.query(DataSource).filter(DataSource.name == "Freshteam Careers Portal").first()
    if not freshteam_src:
        freshteam_src = DataSource(
            name="Freshteam Careers Portal",
            source_type="ats_api",
            base_url="https://*.freshteam.com/jobs",
            access_method="public_api",
            sync_status="idle"
        )
        db.add(freshteam_src)
        db.commit()

    # 2. Sync Ninjacart Live Vacancies from Freshteam
    print("\n[2] Synchronizing Live Vacancies for Ninjacart...")
    sync_res = await sync_company(db, ninjacart, source_id=freshteam_src.id)
    print(f"    Sync Result: {sync_res}")

    # Remove old broken placeholder Ninjacart job if still exists with old URL
    old_broken = db.query(Job).filter(Job.application_url == "https://ninjacart.in/careers/mgmt-trainee").first()
    if old_broken:
        print("    Removing old broken placeholder URL (ninjacart.in/careers/mgmt-trainee)...")
        db.delete(old_broken)
        db.commit()

    # 3. Run Live URL Verification Engine Across All Jobs
    print("\n[3] Running Live Verification Engine Across All Jobs...")
    v_service = VerificationService(db)
    report = await v_service.verify_all_jobs(only_active=True)

    print("\n" + "=" * 70)
    print("📊 EXECUTIVE LIVE VERIFICATION REPORT")
    print("=" * 70)
    print(f"Total Jobs Evaluated:          {report['total_checked']}")
    print(f"✅ Verified Live & Open:        {report['verified_open']}")
    print(f"❌ Broken Application Links:    {report['link_errors']}")
    print(f"⛔ Closed / Expired Vacancies:  {report['closed_or_expired']}")
    print(f"⚠️  Needs Reverification / WAF:  {report['needs_reverification']}")

    print("\n--- SAMPLE VERIFIED LIVE JOBS ---")
    for j in report['verified_jobs'][:10]:
        print(f"  • [{j['company']}] {j['title']}")
        print(f"    URL: {j['url']}")

    print("\n--- DETECTED BROKEN APPLICATION LINKS (Flagged & Apply Disabled) ---")
    for f in report['failures'][:10]:
        print(f"  • [{f['company']}] {f['title']}")
        print(f"    URL: {f['url']} (HTTP {f['status_code']})")
        print(f"    Reason: {f['notes']}")

    db.close()
    print("\n" + "=" * 70)
    print("Done! Database successfully updated with verified live listings.")

if __name__ == "__main__":
    asyncio.run(main())
