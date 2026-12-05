from typing import Optional
from sqlalchemy.orm import Session
from app.repositories.company_repository import CompanyRepository
from app.schemas.company import CompanyCreate, CompanyUpdate, CompanyDetail, CompanyOfficeLocationItem, IndustryBrief

class CompanyService:
    def __init__(self, db: Session):
        self.repo = CompanyRepository(db)

    def get_company_by_slug(self, slug: str) -> Optional[CompanyDetail]:
        company = self.repo.get_by_slug(slug)
        if not company:
            return None

        industries = [
            IndustryBrief(
                id=ci.industry.id,
                name=ci.industry.name,
                slug=ci.industry.slug,
                is_primary=ci.is_primary
            )
            for ci in company.industries if ci.industry
        ]

        active_jobs_count = len([j for j in company.jobs if j.status == "open"])

        return CompanyDetail(
            id=company.id,
            slug=company.slug,
            name=company.name,
            logo_url=company.logo_url,
            website_url=company.website_url,
            short_description=company.short_description,
            description=company.description,
            product_name=company.product_name,
            product_description=company.product_description,
            business_model=company.business_model,
            company_stage=company.company_stage,
            employee_range=company.employee_range,
            founded_year=company.founded_year,
            city=company.city,
            state=company.state,
            office_address=company.office_address,
            latitude=company.latitude,
            longitude=company.longitude,
            map_url=company.map_url,
            careers_url=company.careers_url,
            contact_page_url=company.contact_page_url,
            linkedin_url=company.linkedin_url,
            twitter_url=company.twitter_url,
            verification_status=company.verification_status,
            dpiit_recognition_status=company.dpiit_recognition_status or "NOT_VERIFIED",
            job_availability=company.job_availability or ("AVAILABLE" if active_jobs_count > 0 else "NOT AVAILABLE" if company.careers_url else "VERIFICATION REQUIRED"),
            hiring_source=company.hiring_source,
            last_job_check=company.last_job_check,
            founders=company.founders,
            last_verified_at=company.last_verified_at,
            source_url=company.source_url,
            active_jobs_count=active_jobs_count,
            industries=industries,
            headquarters_location_id=company.headquarters_location_id,
            company_logo_source=company.company_logo_source,
            company_illustration_url=company.company_illustration_url,
            company_illustration_source=company.company_illustration_source,
            illustration_style=company.illustration_style,
            brand_primary_color=company.brand_primary_color,
            brand_color_source=company.brand_color_source,
            image_verification_status=company.image_verification_status,
            office_locations=[CompanyOfficeLocationItem.model_validate(o) for o in company.office_locations],
            created_at=company.created_at,
            updated_at=company.updated_at
        )

    def list_companies(self, **kwargs):
        return self.repo.list_companies(**kwargs)

    def create_company(self, data: CompanyCreate):
        return self.repo.create(data)
