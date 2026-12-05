from typing import Optional
from datetime import datetime
from pydantic import BaseModel

class ContactBase(BaseModel):
    contact_type: str
    name: Optional[str] = None
    title: Optional[str] = None
    value: str
    source_url: Optional[str] = None
    verification_status: Optional[str] = "verified"

class ContactCreate(ContactBase):
    company_id: str

class ContactResponse(ContactBase):
    id: str
    company_id: str
    last_verified_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True
