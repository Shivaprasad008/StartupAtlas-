import time
import re
from datetime import datetime, timedelta
from typing import Optional, Dict, Any, List
import httpx
from sqlalchemy.orm import Session
from app.models.job import Job, JobVerification, JobAuditLog
from app.models.company import Company
from app.db.base import utcnow
from app.core.logging import logger

BROWSER_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Cache-Control": "no-cache",
    "Pragma": "no-cache"
}

# Negative signals indicating page is closed, expired or 404 despite potential 200 wrapper
CLOSED_PATTERNS = [
    re.compile(r"404\s+not\s+found", re.IGNORECASE),
    re.compile(r"page\s+not\s+found", re.IGNORECASE),
    re.compile(r"this\s+job\s+has\s+expired", re.IGNORECASE),
    re.compile(r"this\s+posting\s+has\s+expired", re.IGNORECASE),
    re.compile(r"no\s+longer\s+accepting\s+applications", re.IGNORECASE),
    re.compile(r"position\s+has\s+been\s+closed", re.IGNORECASE),
    re.compile(r"this\s+job\s+is\s+no\s+longer\s+available", re.IGNORECASE),
    re.compile(r"the\s+role\s+you\s+are\s+looking\s+for\s+has\s+been\s+filled", re.IGNORECASE),
    re.compile(r"job\s+opening\s+is\s+closed", re.IGNORECASE),
]

class VerificationService:
    def __init__(self, db: Session):
        self.db = db

    async def verify_job_url(self, job_id: str, admin_user: str = "system") -> Dict[str, Any]:
        """
        Safely verifies a job's application URL.
        - Validates HTTP response & redirects safely.
        - Detects 404, 410, and redirect-away to home/careers portal.
        - Scans content for closure or expiration indicators.
        - Records JobVerification log and JobAuditLog on status changes.
        - Preserves vacancy state: never treats temporary timeout as vacancy closed.
        """
        job = self.db.query(Job).filter(Job.id == job_id).first()
        if not job or not job.application_url:
            return {"success": False, "error": "Job not found or missing application URL"}

        old_status = job.verification_status
        url = job.application_url.strip()
        start_time = time.time()

        status_found = "open"
        status_code = None
        final_url = url
        error_type = None
        notes = None

        try:
            async with httpx.AsyncClient(timeout=10.0, follow_redirects=True, headers=BROWSER_HEADERS) as client:
                res = await client.get(url)
                status_code = res.status_code
                final_url = str(res.url)
                response_time_ms = int((time.time() - start_time) * 1000)

                # 1. Check HTTP Status
                if status_code in (404, 410):
                    status_found = "404"
                    job.verification_status = "Link Error"
                    job.status = "possibly_closed"
                    job.verification_error_details = f"HTTP {status_code} Not Found at {url}"
                    notes = f"Destination returned HTTP {status_code} Not Found"

                elif status_code == 403:
                    # Cloudflare / WAF block. Do NOT mark closed without evidence.
                    status_found = "waf_challenge"
                    job.verification_status = "Needs Reverification"
                    job.verification_error_details = "HTTP 403 Forbidden / Anti-bot verification challenge"
                    notes = "Bot protection blocked direct check. Needs manual verification."

                elif status_code >= 500:
                    status_found = "server_error"
                    job.verification_status = "Needs Reverification"
                    job.verification_error_details = f"Destination server error HTTP {status_code}"
                    notes = "Target server error. Recheck scheduled."

                elif status_code == 200:
                    # Check for generic redirect away from specific role
                    from urllib.parse import urlparse
                    init_parsed = urlparse(url)
                    final_parsed = urlparse(final_url)
                    init_path = init_parsed.path.strip('/')
                    final_path = final_parsed.path.strip('/')
                    redirected_to_root = False

                    # If initial had a deep role path, but final redirected to domain root or generic careers
                    if len(init_path.split('/')) >= 2 and init_parsed.netloc == final_parsed.netloc:
                        if not final_path or final_path.lower() in ('careers', 'jobs', 'en', 'careers/jobs', 'job-board'):
                            redirected_to_root = True

                    if redirected_to_root:
                        status_found = "redirected_to_generic"
                        job.verification_status = "Closed"
                        job.status = "closed"
                        job.verification_error_details = f"Redirected to generic portal: {final_url}"
                        notes = "Role URL redirected away to generic portal; vacancy likely closed."
                    else:
                        # Inspect page text for closure signals
                        page_text = res.text[:50000] # Inspect first 50KB
                        is_closed = any(p.search(page_text) for p in CLOSED_PATTERNS)

                        if is_closed:
                            status_found = "content_closed"
                            job.verification_status = "Closed"
                            job.status = "closed"
                            job.verification_error_details = "Page content indicates job has closed or expired"
                            notes = "Page content contains explicit closed / expired vacancy notice."
                        else:
                            # Vacancy is verified live & open
                            status_found = "open"
                            job.verification_status = "Verified Open"
                            job.status = "open"
                            job.data_confidence = "high"
                            job.verification_error_details = None
                            job.last_successful_verification = utcnow()
                            notes = f"Verified live and accepting applications (HTTP 200, {response_time_ms}ms)"

        except (httpx.TimeoutException, httpx.ConnectTimeout) as e:
            response_time_ms = int((time.time() - start_time) * 1000)
            status_found = "timeout"
            job.verification_status = "Needs Reverification"
            job.verification_error_details = f"Connection timeout: {str(e)}"
            error_type = "Timeout"
            notes = "Target server timed out. Preserving record state."

        except Exception as e:
            response_time_ms = int((time.time() - start_time) * 1000)
            status_found = "error"
            job.verification_status = "Needs Reverification"
            job.verification_error_details = f"Verification error: {str(e)}"
            error_type = type(e).__name__
            notes = f"Error during verification: {str(e)}"

        job.last_verified_at = utcnow()
        job.last_seen_at = utcnow()

        # Record verification history entry
        verification = JobVerification(
            job_id=job.id,
            status_found=status_found,
            http_status_code=status_code,
            response_time_ms=response_time_ms,
            final_url=final_url,
            error_type=error_type,
            notes=notes
        )
        self.db.add(verification)

        # Record audit log if status changed
        if old_status != job.verification_status:
            audit = JobAuditLog(
                job_id=job.id,
                admin_user=admin_user,
                action="verification_status_updated",
                field_name="verification_status",
                old_value=str(old_status),
                new_value=str(job.verification_status),
                notes=notes
            )
            self.db.add(audit)

        self.db.commit()

        return {
            "success": True,
            "job_id": job.id,
            "title": job.title,
            "company": job.company.name if job.company else None,
            "status_code": status_code,
            "verification_status": job.verification_status,
            "status_found": status_found,
            "response_time_ms": response_time_ms,
            "notes": notes,
            "final_url": final_url
        }

    async def verify_all_jobs(self, only_active: bool = True, limit: Optional[int] = None) -> Dict[str, Any]:
        """Runs the verification pipeline across jobs and compiles an audit report."""
        query = self.db.query(Job)
        if only_active:
            query = query.filter(Job.status.in_(["open", "possibly_closed"]))
        if limit:
            query = query.limit(limit)

        jobs = query.all()
        results = {
            "total_checked": len(jobs),
            "verified_open": 0,
            "link_errors": 0,
            "closed_or_expired": 0,
            "needs_reverification": 0,
            "verified_jobs": [],
            "failures": []
        }

        for j in jobs:
            res = await self.verify_job_url(j.id)
            v_status = res.get("verification_status")

            if v_status == "Verified Open":
                results["verified_open"] += 1
                results["verified_jobs"].append({
                    "id": j.id,
                    "title": j.title,
                    "company": j.company.name if j.company else "",
                    "url": j.application_url
                })
            elif v_status == "Link Error":
                results["link_errors"] += 1
                results["failures"].append({
                    "id": j.id,
                    "title": j.title,
                    "company": j.company.name if j.company else "",
                    "url": j.application_url,
                    "status_code": res.get("status_code"),
                    "notes": res.get("notes")
                })
            elif v_status in ("Closed", "Expired"):
                results["closed_or_expired"] += 1
                results["failures"].append({
                    "id": j.id,
                    "title": j.title,
                    "company": j.company.name if j.company else "",
                    "url": j.application_url,
                    "status_code": res.get("status_code"),
                    "notes": res.get("notes")
                })
            else:
                results["needs_reverification"] += 1

        return results

    def mark_stale_records(self, days: int = 14) -> int:
        """Flags records that have not been successfully verified within the stale window."""
        threshold = utcnow() - timedelta(days=days)
        stale_jobs = self.db.query(Job).filter(
            Job.last_verified_at < threshold,
            Job.status == "open"
        ).all()

        for j in stale_jobs:
            j.verification_status = "Needs Reverification"
            j.data_confidence = "low"
            audit = JobAuditLog(
                job_id=j.id,
                admin_user="system",
                action="marked_stale",
                field_name="verification_status",
                old_value="Verified Open",
                new_value="Needs Reverification",
                notes=f"Listing not verified in {days} days; paused from active promotion."
            )
            self.db.add(audit)

        self.db.commit()
        return len(stale_jobs)

    def report_broken_link(self, job_id: str, reported_by: str = "candidate", user_note: Optional[str] = None) -> Dict[str, Any]:
        """Allows candidates or admins to report broken links, disabling apply and flagging for review."""
        job = self.db.query(Job).filter(Job.id == job_id).first()
        if not job:
            return {"success": False, "error": "Job not found"}

        old_status = job.verification_status
        job.verification_status = "Link Error"
        job.verification_error_details = user_note or "Reported broken by candidate"
        
        audit = JobAuditLog(
            job_id=job.id,
            admin_user=reported_by,
            action="broken_link_reported",
            field_name="verification_status",
            old_value=str(old_status),
            new_value="Link Error",
            notes=user_note or "Candidate reported broken link"
        )
        self.db.add(audit)
        self.db.commit()
        return {"success": True, "message": "Broken link recorded. Application link marked for review."}
