import os
import sys
from datetime import datetime, timezone
from sqlalchemy import text

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.db.session import SessionLocal, engine
from app.models.job import Job
from app.utils.url_validator import validate_application_url


def normalize_experience_bucket(exp_min, exp_max, fresher_eligible: bool | None, title: str) -> tuple[str, bool]:
    """
    Normalize experience into:
    Fresher, 0-1 years, 1-3 years, 3-5 years, 5-10 years, 10+ years, Not specified.
    Never mark an experienced role (min >= 2) as fresher_eligible.
    """
    is_fresher = bool(fresher_eligible)
    if exp_min is not None and exp_min >= 2:
        is_fresher = False

    if exp_min is None and exp_max is None:
        if is_fresher:
            return "Fresher", True
        return "Not specified", False

    mn = exp_min if exp_min is not None else 0
    if mn == 0:
        if is_fresher and (exp_max is None or exp_max == 0):
            return "Fresher", True
        return "0–1 years", is_fresher
    if mn == 1 or (mn < 3 and (exp_max is None or exp_max <= 3)):
        return "1–3 years", False
    if mn < 5:
        return "3–5 years", False
    if mn < 10:
        return "5–10 years", False
    return "10+ years", False


def ensure_job_details_url_column():
    with engine.connect() as conn:
        cols = [row[1] for row in conn.execute(text("PRAGMA table_info(jobs)")).fetchall()]
        if "job_details_url" not in cols:
            conn.execute(text("ALTER TABLE jobs ADD COLUMN job_details_url VARCHAR(1000)"))
            conn.commit()
            print("[MIGRATION] Added 'job_details_url' column to jobs table.")


def run_repair():
    ensure_job_details_url_column()
    db = SessionLocal()
    try:
        jobs = db.query(Job).filter(Job.deleted_at.is_(None)).all()
        total_existing = len(jobs)
        careers_only_found = 0
        repaired_urls = 0
        incomplete_marked = 0
        expired_or_closed = 0
        verified_app_links = 0

        for job in jobs:
            comp = job.company
            home_urls = {
                u.strip().rstrip("/").lower()
                for u in [comp.careers_url if comp else None, comp.website_url if comp else None]
                if u
            }

            app_u = (job.application_url or "").strip()
            src_u = (job.source_url or "").strip()

            # Check if pointing only to generic careers/website page
            if app_u and app_u.rstrip("/").lower() in home_urls:
                careers_only_found += 1
                if src_u and src_u.rstrip("/").lower() not in home_urls:
                    job.application_url = src_u
                    repaired_urls += 1
                else:
                    job.application_url = None
                    job.verification_status = "Link Error"
                    incomplete_marked += 1

            # Separate job_details_url and application_url cleanly
            if job.application_url:
                if job.source_platform == "lever" and job.application_url.endswith("/apply"):
                    job.job_details_url = job.application_url[:-6]
                elif src_u and src_u.rstrip("/").lower() not in home_urls:
                    job.job_details_url = src_u
                else:
                    job.job_details_url = job.application_url

            # Flag non-vacancy generic talent pools or broken records
            title_lower = (job.title or "").lower()
            desc_len = len((job.description or "").strip())
            if "join the talent pool" in title_lower or desc_len < 60:
                if job.status == "open":
                    job.status = "closed"
                    job.lifecycle_status = "expired"
                    job.verification_status = "Closed"
                    job.expired_at = datetime.now(timezone.utc).replace(tzinfo=None)
                    job.expiration_reason = "generic_talent_pool_or_incomplete"
                    incomplete_marked += 1

            # Normalize experience label & fresher eligibility
            label, fresher_ok = normalize_experience_bucket(
                job.experience_min, job.experience_max, job.fresher_eligible, job.title
            )
            job.experience_label = label
            job.fresher_eligible = fresher_ok

            if job.status != "open" or job.lifecycle_status == "expired" or job.verification_status in ("Closed", "Expired"):
                expired_or_closed += 1
            else:
                ok, _, _ = validate_application_url(job.application_url)
                if ok:
                    verified_app_links += 1

        db.commit()
        print("=== DATA REPAIR & NORMALIZATION REPORT ===")
        print(f"Total existing job records:          {total_existing}")
        print(f"Records pointing to careers pages:   {careers_only_found}")
        print(f"Repaired job-specific URLs:          {repaired_urls}")
        print(f"Incomplete / talent-pool closed:     {incomplete_marked}")
        print(f"Confirmed closed/expired records:    {expired_or_closed}")
        print(f"Valid individual application links:  {verified_app_links}")
    finally:
        db.close()


if __name__ == "__main__":
    run_repair()
