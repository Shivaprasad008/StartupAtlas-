from typing import List, Optional
from sqlalchemy.orm import Session
from app.models.contact import RecruitmentContact
from app.models.company import Company
from app.schemas.contact import ContactResponse, ContactCreate

class ContactService:
    def __init__(self, db: Session):
        self.db = db

    def get_contacts_by_company_slug(self, slug: str) -> List[ContactResponse]:
        company = self.db.query(Company).filter(Company.slug == slug).first()
        if not company:
            return []
        
        contacts = self.db.query(RecruitmentContact).filter(RecruitmentContact.company_id == company.id).all()
        return [ContactResponse.from_orm(c) for c in contacts]

    def add_contact(self, data: ContactCreate) -> RecruitmentContact:
        contact = RecruitmentContact(
            company_id=data.company_id,
            contact_type=data.contact_type,
            name=data.name,
            title=data.title,
            value=data.value,
            source_url=data.source_url,
            verification_status=data.verification_status or "verified"
        )
        self.db.add(contact)
        self.db.commit()
        self.db.refresh(contact)
        return contact
