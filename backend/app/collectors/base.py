from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional

class BaseCollector(ABC):
    def __init__(self, platform_name: str):
        self.platform_name = platform_name

    @abstractmethod
    async def fetch_jobs(self, *args: Any, **kwargs: Any) -> Any:
        """Fetch raw jobs from ATS API or source"""
        pass

    @abstractmethod
    def normalize_job(self, raw_job: Dict[str, Any], company_id: str) -> Dict[str, Any]:
        """Normalize platform specific schema into common Job schema"""
        pass
