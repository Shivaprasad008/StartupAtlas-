from typing import Dict, Any
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.services.search_service import SearchService

router = APIRouter()


@router.get("", response_model=Dict[str, Any])
def search(
    q: str = Query(..., min_length=1, description="Search term"),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
):
    service = SearchService(db)
    return service.unified_search(q=q, page=page, limit=limit)
