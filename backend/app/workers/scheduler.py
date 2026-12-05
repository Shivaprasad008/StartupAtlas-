import asyncio
from datetime import datetime, timezone, timedelta
from typing import Optional
from app.core.config import settings
from app.core.logging import logger

def seconds_until_next_ist_hour(target_hour: int = 3, target_minute: int = 0) -> float:
    """Calculate seconds remaining until the next occurrence of target_hour:target_minute in IST (Asia/Kolkata)."""
    now_utc = datetime.now(timezone.utc)
    ist_offset = timedelta(hours=5, minutes=30)
    now_ist = now_utc + ist_offset

    target_today = now_ist.replace(hour=target_hour, minute=target_minute, second=0, microsecond=0)
    if now_ist >= target_today:
        target_next = target_today + timedelta(days=1)
    else:
        target_next = target_today

    diff = (target_next - now_ist).total_seconds()
    return max(5.0, diff)

class BackgroundScheduler:
    """
    Automated daily job scheduler for StartupAtlas India.
    Runs daily Adzuna job ingestion and expiration at 3:00 AM IST.
    """
    def __init__(self):
        self._running = False
        self._task: Optional[asyncio.Task] = None
        self._last_run_at: Optional[datetime] = None
        self._last_run_status: str = "never_run"

    async def start(self):
        if not settings.JOB_SYNC_ENABLED:
            logger.info("Background job scheduler is disabled (JOB_SYNC_ENABLED=False).")
            return

        self._running = True
        logger.info(f"Background job scheduler started. Target daily sync: {settings.JOB_SYNC_HOUR_IST}:00 AM IST.")

        while self._running:
            try:
                wait_sec = seconds_until_next_ist_hour(settings.JOB_SYNC_HOUR_IST, 0)
                logger.info(f"Next scheduled daily Adzuna sync in {wait_sec/3600:.2f} hours ({int(wait_sec)}s).")
                await asyncio.sleep(wait_sec)

                if not self._running:
                    break

                logger.info("Executing scheduled daily Adzuna sync (3:00 AM IST)...")
                await self.trigger_sync_now()

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Scheduler exception: {e}")
                await asyncio.sleep(60)

    async def trigger_sync_now(self) -> dict:
        """Trigger an immediate sync run (callable via API or administrative CLI)."""
        from app.services.adzuna_sync_service import AdzunaSyncService
        logger.info("Starting Adzuna sync run...")
        service = AdzunaSyncService()
        try:
            res = await service.run_sync()
            from app.db.session import SessionLocal
            from app.workers.job_sync_worker import expire_stale_jobs, sync_all_registered_companies
            db = SessionLocal()
            try:
                ats_res = await sync_all_registered_companies(db)
                expiry_res = expire_stale_jobs(db, max_age_days=14)
                res["ats_sync"] = {
                    "companies": ats_res.get("total_companies_evaluated", 0),
                    "created": ats_res.get("total_jobs_created", 0),
                    "updated": ats_res.get("total_jobs_updated", 0),
                }
                res["stale_expired"] = expiry_res.get("expired_jobs", 0)
            finally:
                db.close()
            self._last_run_at = datetime.now(timezone.utc)
            self._last_run_status = res.get("status", "completed")
            logger.info(f"Adzuna + ATS sync run completed: created={res.get('created')}, updated={res.get('updated')}, expired={res.get('expired')}")
            return res
        except Exception as e:
            logger.error(f"Adzuna sync run failed: {e}")
            self._last_run_status = "failed"
            return {"success": False, "error": str(e)}
        finally:
            service.close()

    def get_status(self) -> dict:
        return {
            "running": self._running,
            "job_sync_enabled": settings.JOB_SYNC_ENABLED,
            "target_hour_ist": f"{settings.JOB_SYNC_HOUR_IST}:00 AM IST",
            "last_run_at": self._last_run_at.isoformat() if self._last_run_at else None,
            "last_run_status": self._last_run_status,
            "seconds_until_next_run": seconds_until_next_ist_hour(settings.JOB_SYNC_HOUR_IST, 0) if self._running else None
        }

    def stop(self):
        self._running = False
        if self._task:
            self._task.cancel()
        logger.info("Background job scheduler stopped.")

scheduler = BackgroundScheduler()
