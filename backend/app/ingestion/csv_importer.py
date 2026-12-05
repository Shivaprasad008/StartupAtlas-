import csv
import io
import json
import re
from datetime import datetime
from typing import Dict, Any, List, Tuple
from sqlalchemy.orm import Session
from app.models.company import Company, Industry, CompanyIndustry
from app.models.job import Job
from app.models.contact import RecruitmentContact
from app.utils.validators import slugify, clean_url
from app.ingestion.deduplicator import JobDeduplicator

class CsvImporter:
    def __init__(self, db: Session):
        self.db = db
        self.deduplicator = JobDeduplicator(db)

    def parse_csv_content(self, text: str) -> List[Dict[str, str]]:
        f = io.StringIO(text.strip())
        reader = csv.DictReader(f)
        return [row for row in reader]

    def validate_company_row(self, row: Dict[str, str], row_idx: int) -> List[str]:
        errors = []
        if not row.get("company_name", "").strip():
            errors.append("company_name is required")
        website = row.get("website_url", "").strip()
        if website and not (website.startswith("http://") or website.startswith("https://")):
            errors.append("website_url must start with http:// or https://")
        return errors

    def validate_job_row(self, row: Dict[str, str], row_idx: int) -> List[str]:
        errors = []
        if not row.get("company_name", "").strip():
            errors.append("company_name is required")
        if not row.get("job_title", "").strip():
            errors.append("job_title is required")
        app_url = row.get("application_url", "").strip()
        if app_url and not (app_url.startswith("http://") or app_url.startswith("https://")):
            errors.append("application_url must start with http:// or https://")
        return errors

    def import_companies(self, text: str, dry_run: bool = False) -> Dict[str, Any]:
        rows = self.parse_csv_content(text)
        if not rows:
            return {"error": "CSV contains no rows"}

        validation_errors = []
        for idx, row in enumerate(rows):
            errs = self.validate_company_row(row, idx + 2)
            if errs:
                validation_errors.append({"row": idx + 2, "errors": errs})

        if validation_errors and not dry_run:
            return {"success": False, "errors": validation_errors}

        if dry_run:
            return {
                "success": True,
                "dry_run": True,
                "total_rows": len(rows),
                "valid_rows": len(rows) - len(validation_errors),
                "errors": validation_errors,
                "preview": rows[:5]
            }

        created = 0
        updated = 0

        for row in rows:
            name = row.get("company_name", "").strip()
            if not name:
                continue

            slug = slugify(name)
            company = self.db.query(Company).filter(Company.slug == slug).first()

            website = clean_url(row.get("website_url"))
            careers = clean_url(row.get("careers_url"))
            recruitment_url = clean_url(row.get("recruitment_contact_url"))
            public_email = row.get("public_business_email", "").strip() or None
            linkedin = clean_url(row.get("professional_profile_url"))
            
            industry_name = row.get("industry", "").strip()

            # Detect ATS provider and board token if not explicitly provided
            ats_provider = row.get("ats_provider", "").strip().lower() or None
            ats_token = row.get("ats_board_token", "").strip() or None

            if not ats_provider and careers:
                careers_lower = careers.lower()
                if "greenhouse.io" in careers_lower:
                    ats_provider = "greenhouse"
                    m = re.search(r'boards\.greenhouse\.io/([^/?#]+)', careers, re.IGNORECASE)
                    if m: ats_token = m.group(1)
                elif "lever.co" in careers_lower:
                    ats_provider = "lever"
                    m = re.search(r'jobs\.lever\.co/([^/?#]+)', careers, re.IGNORECASE)
                    if m: ats_token = m.group(1)
                elif "ashbyhq.com" in careers_lower:
                    ats_provider = "ashby"
                    m = re.search(r'jobs\.ashbyhq\.com/([^/?#]+)', careers, re.IGNORECASE)
                    if m: ats_token = m.group(1)

            # Known company presets
            if not ats_provider:
                slug_lower = slug.lower()
                if slug_lower in ("postman", "hasura"):
                    ats_provider = "greenhouse"
                    ats_token = slug_lower
                elif slug_lower in ("razorpay",):
                    ats_provider = "lever"
                    ats_token = slug_lower
                elif slug_lower in ("darwinbox",):
                    ats_provider = "ashby"
                    ats_token = slug_lower

            if not company:
                company = Company(
                    name=name,
                    slug=slug,
                    website_url=website,
                    product_name=row.get("product_name", "").strip() or None,
                    short_description=row.get("product_description", "").strip() or None,
                    company_stage=row.get("company_stage", "").strip() or "Early",
                    city=row.get("headquarters_city", "").strip() or None,
                    state=row.get("state", "").strip() or None,
                    office_address=row.get("office_address", "").strip() or None,
                    careers_url=careers,
                    ats_provider=ats_provider,
                    ats_board_token=ats_token,
                    contact_page_url=recruitment_url,
                    linkedin_url=linkedin,
                    source_url=row.get("source_url", "").strip() or None,
                    verification_status=row.get("verification_status", "verified").strip() or "verified",
                    last_verified_at=datetime.utcnow()
                )
                self.db.add(company)
                self.db.flush()
                created += 1
            else:
                company.website_url = website or company.website_url
                company.product_name = row.get("product_name", "").strip() or company.product_name
                company.short_description = row.get("product_description", "").strip() or company.short_description
                company.careers_url = careers or company.careers_url
                if ats_provider:
                    company.ats_provider = ats_provider
                if ats_token:
                    company.ats_board_token = ats_token
                company.contact_page_url = recruitment_url or company.contact_page_url
                company.linkedin_url = linkedin or company.linkedin_url
                company.last_verified_at = datetime.utcnow()
                updated += 1

            # Attach industry
            if industry_name:
                ind = self.db.query(Industry).filter(Industry.name == industry_name).first()
                if not ind:
                    ind = Industry(name=industry_name, slug=slugify(industry_name))
                    self.db.add(ind)
                    self.db.flush()

                ci = self.db.query(CompanyIndustry).filter(
                    CompanyIndustry.company_id == company.id,
                    CompanyIndustry.industry_id == ind.id
                ).first()
                if not ci:
                    self.db.add(CompanyIndustry(company_id=company.id, industry_id=ind.id, is_primary=True))

            # Recruitment contact if present
            if public_email:
                contact = self.db.query(RecruitmentContact).filter(
                    RecruitmentContact.company_id == company.id,
                    RecruitmentContact.value == public_email
                ).first()
                if not contact:
                    self.db.add(RecruitmentContact(
                        company_id=company.id,
                        contact_type="email",
                        name="Recruitment Desk",
                        value=public_email,
                        source_url=row.get("source_url", "").strip() or None,
                        verification_status="verified"
                    ))

        self.db.commit()
        return {
            "success": True,
            "created": created,
            "updated": updated,
            "total": len(rows)
        }

    def import_jobs(self, text: str, dry_run: bool = False) -> Dict[str, Any]:
        rows = self.parse_csv_content(text)
        if not rows:
            return {"error": "CSV contains no rows"}

        validation_errors = []
        for idx, row in enumerate(rows):
            errs = self.validate_job_row(row, idx + 2)
            if errs:
                validation_errors.append({"row": idx + 2, "errors": errs})

        if validation_errors and not dry_run:
            return {"success": False, "errors": validation_errors}

        if dry_run:
            return {
                "success": True,
                "dry_run": True,
                "total_rows": len(rows),
                "valid_rows": len(rows) - len(validation_errors),
                "errors": validation_errors,
                "preview": rows[:5]
            }

        created = 0
        updated = 0
        skipped = 0

        for row in rows:
            comp_name = row.get("company_name", "").strip()
            if not comp_name:
                continue

            slug = slugify(comp_name)
            company = self.db.query(Company).filter(Company.slug == slug).first()
            if not company:
                skipped += 1
                continue

            title = row.get("job_title", "").strip()
            app_url = clean_url(row.get("application_url") or row.get("job_url"))
            
            # Skills
            skills_raw = row.get("required_skills", "").strip()
            skills_list = [s.strip() for s in skills_raw.split(";") if s.strip()] if skills_raw else []

            # Experience
            exp_min = int(row["experience_min"]) if row.get("experience_min") and row["experience_min"].isdigit() else None
            exp_max = int(row["experience_max"]) if row.get("experience_max") and row["experience_max"].isdigit() else None
            
            fresher_raw = row.get("fresher_eligible", "").lower()
            fresher_eligible = True if fresher_raw in ("true", "1", "yes") else (True if exp_min == 0 else False)

            # Salary
            salary_min = float(row["salary_min"]) if row.get("salary_min") and row["salary_min"].replace('.', '', 1).isdigit() else None
            salary_max = float(row["salary_max"]) if row.get("salary_max") and row["salary_max"].replace('.', '', 1).isdigit() else None

            existing = self.deduplicator.find_duplicate(company.id, title, app_url)
            if existing:
                existing.department = row.get("department", "").strip() or existing.department
                existing.role_category = row.get("role_category", "").strip() or existing.role_category
                existing.work_mode = row.get("work_mode", "").strip() or existing.work_mode
                existing.employment_type = row.get("employment_type", "").strip() or existing.employment_type
                existing.salary_min = salary_min or existing.salary_min
                existing.salary_max = salary_max or existing.salary_max
                existing.last_verified_at = datetime.utcnow()
                existing.last_seen_at = datetime.utcnow()
                updated += 1
            else:
                job = Job(
                    company_id=company.id,
                    title=title,
                    department=row.get("department", "").strip() or None,
                    role_category=row.get("role_category", "").strip() or None,
                    employment_type=row.get("employment_type", "full-time").strip() or "full-time",
                    work_mode=row.get("work_mode", "onsite").strip() or "onsite",
                    city=row.get("location", "").strip() or company.city,
                    state=company.state,
                    location_text=row.get("location", "").strip() or f"{company.city}, {company.state}",
                    experience_min=exp_min,
                    experience_max=exp_max,
                    fresher_eligible=fresher_eligible,
                    required_skills=json.dumps(skills_list) if skills_list else None,
                    salary_min=salary_min,
                    salary_max=salary_max,
                    salary_currency=row.get("salary_currency", "INR").strip() or "INR",
                    application_url=app_url,
                    source_url=clean_url(row.get("source_url")),
                    source_platform="csv",
                    status=row.get("job_status", "open").strip() or "open",
                    data_confidence="medium",
                    last_verified_at=datetime.utcnow()
                )
                self.db.add(job)
                created += 1

        self.db.commit()
        return {
            "success": True,
            "created": created,
            "updated": updated,
            "skipped": skipped,
            "total": len(rows)
        }
