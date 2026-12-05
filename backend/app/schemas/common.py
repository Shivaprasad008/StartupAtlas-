from typing import Generic, TypeVar, List, Optional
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
    total_companies: int
    verified_companies: int
    total_jobs: int
    verified_jobs: Optional[int] = 0
    fresher_jobs: int
    total_cities: int
    total_industries: int
    last_updated: Optional[str] = None
