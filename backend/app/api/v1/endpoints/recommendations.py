from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.ai import RecommendationsResponse
from app.services.matching_service import RecommendationEngine

router = APIRouter()


@router.get("", response_model=RecommendationsResponse)
def list_recommendations(
    category: Optional[str] = Query(None, description="excellent, good, potential"),
    fresher_only: bool = Query(False),
    city: Optional[str] = Query(None),
    work_mode: Optional[str] = Query(None),
    sort_by: str = Query("relevance", description="relevance, eligibility, freshness"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get personalized job recommendations for the authenticated candidate."""
    res = RecommendationEngine.get_recommendations(
        db=db,
        user=current_user,
        category=category,
        fresher_only=fresher_only,
        city=city,
        work_mode=work_mode,
        sort_by=sort_by,
    )
    if res.total == 0 and not any([category, fresher_only, city, work_mode]):
        return RecommendationEngine.refresh_recommendations(db, current_user)
    return res


@router.post("/refresh", response_model=RecommendationsResponse)
def refresh_recommendations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Recalculate recommendations from the candidate's reviewed profile and live vacancies."""
    return RecommendationEngine.refresh_recommendations(db, current_user)
