from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.services.contact_service import ContactService
from app.schemas.contact import ContactResponse

router = APIRouter()

@router.get("/companies/{slug}/contacts", response_model=List[ContactResponse])
def get_company_contacts(slug: str, db: Session = Depends(get_db)):
    service = ContactService(db)
    return service.get_contacts_by_company_slug(slug)
