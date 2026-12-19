from typing import Generic, TypeVar, List, Optional, Dict
from pydantic import BaseModel

T = TypeVar("T")

class PaginationMeta(BaseModel):
    page: int
    limit: int
    total: int
    totalPages: int

class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T]
    pagination: PaginationMeta

class StatisticsResponse(BaseModel):
    india_dpiit_recognized_startups: int = 262000
    dpiit_count_as_of: str = "2026-11-09"
    dpiit_source_url: str = "https://www.pib.gov.in/PressNoteDetails.aspx?ModuleId=3&NoteId=160746&lang=1&reg=48"
    total_companies: int
    verified_companies: int
    companies_hiring: int = 0
    total_open_jobs: int = 0
    verified_open_jobs: int = 0
    total_jobs: int
    verified_jobs: Optional[int] = 0
    live_verified_jobs: int = 0
    fresher_jobs: int
    internship_jobs: int = 0
    total_cities: int
    states_covered: int = 0
    total_industries: int
    companies_with_careers_pages: int = 0
    companies_with_careers_page: int = 0
    dpiit_national_benchmark: int = 262000
    dpiit_benchmark_label: str = "2.62 lakh+ DPIIT-recognised startups"
    dpiit_benchmark_source: str = "Press Information Bureau (PIB), Govt. of India"
    dpiit_benchmark_date: str = "2026-11-09"
    metric_definitions: Dict[str, str] = {}
    last_updated: Optional[str] = None
