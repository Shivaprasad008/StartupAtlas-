from typing import List, Dict, Any
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.session import get_db
from app.models.company import Industry, CompanyIndustry

router = APIRouter()

@router.get("", response_model=List[Dict[str, Any]])
def list_industries(db: Session = Depends(get_db)):
    # Return industries with company counts
    results = (
        db.query(
            Industry.id,
            Industry.name,
            Industry.slug,
            Industry.description,
            func.count(CompanyIndustry.id).label("company_count")
        )
        .outerjoin(CompanyIndustry, Industry.id == CompanyIndustry.industry_id)
        .group_by(Industry.id)
        .order_by(func.count(CompanyIndustry.id).desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "name": r.name,
            "slug": r.slug,
            "description": r.description,
            "company_count": r.company_count
        }
        for r in results
    ]
