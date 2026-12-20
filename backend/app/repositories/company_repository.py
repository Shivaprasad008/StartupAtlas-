import json
from typing import Optional, List
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_, func, case
from app.models.company import Company, CompanyIndustry, Industry
from app.models.job import Job
from app.schemas.company import CompanyCreate, CompanyUpdate, CompanyListItem, CompanyDetail, CompanyOfficeLocationItem, IndustryBrief
from app.utils.validators import slugify

class CompanyRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, company_id: str) -> Optional[Company]:
        return self.db.query(Company).filter(Company.id == company_id, Company.deleted_at == None).first()

    def get_by_slug(self, slug: str) -> Optional[Company]:
        return (
            self.db.query(Company)
            .options(
                joinedload(Company.industries).joinedload(CompanyIndustry.industry),
                joinedload(Company.contacts)
            )
            .filter(Company.slug == slug, Company.deleted_at == None)
            .first()
        )

    def get_by_name(self, name: str) -> Optional[Company]:
        return self.db.query(Company).filter(func.lower(Company.name) == name.strip().lower()).first()

    def list_companies(
        self,
        q: Optional[str] = None,
        industry: Optional[str] = None,
        city: Optional[str] = None,
        state: Optional[str] = None,
        company_stage: Optional[str] = None,
        verification_status: Optional[str] = None,
        job_availability: Optional[str] = None,
        has_active_jobs: Optional[bool] = None,
        page: int = 1,
        limit: int = 20
    ):
        query = self.db.query(Company).filter(Company.deleted_at == None)

        if q:
            tokens = [t.strip().lower() for t in q.split() if t.strip()]
            for tok in tokens:
                search_term = f"%{tok}%"
                query = query.filter(
                    or_(
                        func.lower(Company.name).like(search_term),
                        func.lower(Company.short_description).like(search_term),
                        func.lower(Company.product_name).like(search_term),
                        func.lower(Company.product_description).like(search_term),
                        func.lower(Company.city).like(search_term),
                        func.lower(Company.state).like(search_term),
                        Company.industries.any(
                            CompanyIndustry.industry.has(func.lower(Industry.name).like(search_term))
                        ),
                    )
                )

        if city:
            query = query.filter(func.lower(Company.city) == city.lower())

        if state:
            query = query.filter(func.lower(Company.state) == state.lower())

        if company_stage:
            query = query.filter(func.lower(Company.company_stage) == company_stage.lower())

        if verification_status:
            vs = verification_status.lower()
            if vs == "verified":
                query = query.filter(
                    func.lower(Company.verification_status).in_([
                        "verified",
                        "dpiit_recognized",
                        "state_gov_recognized",
                        "incubator_backed",
                        "verified_official_startup",
                    ])
                )
            elif vs == "unverified":
                query = query.filter(
                    func.lower(Company.verification_status).in_([
                        "unverified",
                        "unverified_public_lead",
                    ])
                )
            else:
                query = query.filter(func.lower(Company.verification_status) == vs)

        if job_availability:
            query = query.filter(func.upper(Company.job_availability) == job_availability.upper())

        if industry:
            query = query.join(Company.industries).join(CompanyIndustry.industry).filter(
                or_(
                    func.lower(Industry.slug) == industry.lower(),
                    func.lower(Industry.name) == industry.lower()
                )
            )

        if has_active_jobs:
            query = query.filter(
                Company.jobs.any(
                    (Job.deleted_at.is_(None)) & (Job.status == "open")
                )
            )

        verified_priority = case(
            (
                (func.upper(Company.job_availability) == "AVAILABLE")
                & func.lower(Company.verification_status).in_([
                    "verified",
                    "dpiit_recognized",
                    "state_gov_recognized",
                    "incubator_backed",
                    "verified_official_startup",
                ]),
                0,
            ),
            (func.upper(Company.job_availability) == "AVAILABLE", 1),
            (
                func.lower(Company.verification_status).in_([
                    "verified",
                    "dpiit_recognized",
                    "state_gov_recognized",
                    "incubator_backed",
                    "verified_official_startup",
                ]),
                2,
            ),
            else_=3,
        )

        total = query.count()
        offset = (page - 1) * limit
        companies = (
            query.order_by(verified_priority.asc(), Company.name.asc())
            .offset(offset)
            .limit(limit)
            .all()
        )

        # Map to items with active jobs count
        items = []
        for c in companies:
            job_count = self.db.query(Job).filter(Job.company_id == c.id, Job.status == "open").count()
            if has_active_jobs and job_count == 0:
                continue

            industries = [
                IndustryBrief(
                    id=ci.industry.id,
                    name=ci.industry.name,
                    slug=ci.industry.slug,
                    is_primary=ci.is_primary
                )
                for ci in c.industries if ci.industry
            ]
            items.append(
                CompanyListItem(
                    id=c.id,
                    slug=c.slug,
                    name=c.name,
                    logo_url=c.logo_url,
                    website_url=c.website_url,
                    short_description=c.short_description,
                    product_name=c.product_name,
                    company_stage=c.company_stage,
                    city=c.city,
                    state=c.state,
                    careers_url=c.careers_url,
                    verification_status=c.verification_status,
                    dpiit_recognition_status=c.dpiit_recognition_status or "NOT_VERIFIED",
                    job_availability=c.job_availability or ("AVAILABLE" if job_count > 0 else "NOT AVAILABLE" if c.careers_url else "VERIFICATION REQUIRED"),
                    hiring_source=c.hiring_source,
                    last_job_check=c.last_job_check,
                    founders=c.founders,
                    last_verified_at=c.last_verified_at,
                    active_jobs_count=job_count,
                    industries=industries,
                    headquarters_location_id=c.headquarters_location_id,
                    company_logo_source=c.company_logo_source,
                    company_illustration_url=c.company_illustration_url,
                    company_illustration_source=c.company_illustration_source,
                    illustration_style=c.illustration_style,
                    brand_primary_color=c.brand_primary_color,
                    brand_color_source=c.brand_color_source,
                    image_verification_status=c.image_verification_status,
                    office_locations=[CompanyOfficeLocationItem.model_validate(o) for o in c.office_locations],
                )
            )

        return items, total

    def create(self, data: CompanyCreate) -> Company:
        slug = data.slug or slugify(data.name)
        # Ensure slug uniqueness
        base_slug = slug
        counter = 1
        while self.db.query(Company).filter(Company.slug == slug).first():
            slug = f"{base_slug}-{counter}"
            counter += 1

        company = Company(
            name=data.name,
            slug=slug,
            website_url=data.website_url,
            logo_url=data.logo_url,
            short_description=data.short_description,
            description=data.description,
            product_name=data.product_name,
            product_description=data.product_description,
            business_model=data.business_model,
            company_stage=data.company_stage,
            employee_range=data.employee_range,
            founded_year=data.founded_year,
            city=data.city,
            state=data.state,
            country=data.country,
            office_address=data.office_address,
            careers_url=data.careers_url,
            contact_page_url=data.contact_page_url,
            linkedin_url=data.linkedin_url,
            twitter_url=data.twitter_url,
            verification_status=data.verification_status or "verified"
        )
        self.db.add(company)
        self.db.commit()
        self.db.refresh(company)

        # Attach industries if provided
        if data.industry_ids:
            for ind_id in data.industry_ids:
                ci = CompanyIndustry(company_id=company.id, industry_id=ind_id)
                self.db.add(ci)
            self.db.commit()

        return company
