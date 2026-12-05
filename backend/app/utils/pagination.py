from typing import TypeVar, List, Any
from math import ceil
from sqlalchemy.orm import Query
from app.schemas.common import PaginationMeta, PaginatedResponse

T = TypeVar("T")

def paginate(query: Query, page: int = 1, limit: int = 20) -> tuple[List[Any], PaginationMeta]:
    total = query.count()
    total_pages = ceil(total / limit) if total > 0 else 1
    
    offset = (page - 1) * limit
    items = query.offset(offset).limit(limit).all()
    
    meta = PaginationMeta(
        page=page,
        limit=limit,
        total=total,
        totalPages=total_pages
    )
    return items, meta
