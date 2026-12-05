import httpx
from typing import Optional, Dict, Any
from app.core.logging import logger

class OfficialCareersCollector:
    """Discovers and verifies official career page URLs for startups"""
    def __init__(self):
        pass

    async def verify_careers_page(self, url: str) -> Dict[str, Any]:
        try:
            async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
                res = await client.get(url)
                return {
                    "is_live": res.status_code == 200,
                    "status_code": res.status_code,
                    "final_url": str(res.url)
                }
        except Exception as e:
            logger.warning(f"Failed to reach careers URL {url}: {e}")
            return {
                "is_live": False,
                "status_code": None,
                "error": str(e)
            }
