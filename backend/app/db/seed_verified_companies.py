import uuid
from datetime import datetime
from app.db.session import SessionLocal
from app.models.company import Company

VERIFIED_ATS_COMPANIES = [
    {
        "name": "Groww",
        "slug": "groww",
        "ats_provider": "greenhouse",
        "ats_board_token": "groww",
        "careers_url": "https://groww.in/careers",
        "website_url": "https://groww.in",
        "city": "Bengaluru",
        "state": "Karnataka",
        "country": "India",
        "company_stage": "Growth",
        "description": "Groww is an online investment platform that allows users to invest in mutual funds, stocks, and direct US stocks.",
        "verification_status": "verified"
    },
    {
        "name": "InMobi",
        "slug": "inmobi",
        "ats_provider": "greenhouse",
        "ats_board_token": "inmobi",
        "careers_url": "https://www.inmobi.com/company/careers/",
        "website_url": "https://www.inmobi.com",
        "city": "Bengaluru",
        "state": "Karnataka",
        "country": "India",
        "company_stage": "Mature",
        "description": "InMobi drives real connections between brands and consumers through intelligent mobile advertising and marketing platforms.",
        "verification_status": "verified"
    },
    {
        "name": "Druva",
        "slug": "druva",
        "ats_provider": "greenhouse",
        "ats_board_token": "druva",
        "careers_url": "https://www.druva.com/about/careers/",
        "website_url": "https://www.druva.com",
        "city": "Pune",
        "state": "Maharashtra",
        "country": "India",
        "company_stage": "Mature",
        "description": "Druva enables cyber, data and operational resilience for enterprise data with a 100% SaaS Data Resiliency Cloud platform.",
        "verification_status": "verified"
    },
    {
        "name": "Sarvam AI",
        "slug": "sarvam-ai",
        "ats_provider": "ashby",
        "ats_board_token": "sarvam",
        "careers_url": "https://www.sarvam.ai/careers",
        "website_url": "https://www.sarvam.ai",
        "city": "Bengaluru",
        "state": "Karnataka",
        "country": "India",
        "company_stage": "Early",
        "description": "Sarvam AI builds foundational AI models and generative AI systems specifically tailored for Indian languages and enterprise use cases.",
        "verification_status": "verified"
    },
    {
        "name": "CRED",
        "slug": "cred",
        "ats_provider": "lever",
        "ats_board_token": "cred",
        "careers_url": "https://careers.cred.club",
        "website_url": "https://cred.club",
        "city": "Bengaluru",
        "state": "Karnataka",
        "country": "India",
        "company_stage": "Growth",
        "description": "CRED is an Indian fintech platform rewarding creditworthy individuals for timely credit card payments with exclusive perks and financial services.",
        "verification_status": "verified"
    },
    {
        "name": "Meesho",
        "slug": "meesho",
        "ats_provider": "lever",
        "ats_board_token": "meesho",
        "careers_url": "https://www.meesho.io/careers",
        "website_url": "https://meesho.com",
        "city": "Bengaluru",
        "state": "Karnataka",
        "country": "India",
        "company_stage": "Growth",
        "description": "Meesho is an Indian social commerce platform enabling small businesses and individuals to start online storefronts across tier-2+ markets.",
        "verification_status": "verified"
    }
]

def seed_verified_companies():
    db = SessionLocal()
    try:
        now = datetime.utcnow()
        for comp_data in VERIFIED_ATS_COMPANIES:
            existing = db.query(Company).filter(
                (Company.slug == comp_data["slug"]) | (Company.name == comp_data["name"])
            ).first()

            if existing:
                existing.ats_provider = comp_data["ats_provider"]
                existing.ats_board_token = comp_data["ats_board_token"]
                existing.careers_url = comp_data["careers_url"]
                existing.website_url = comp_data["website_url"]
                existing.verification_status = comp_data["verification_status"]
                existing.last_verified_at = now
                existing.updated_at = now
                print(f"Updated verified company: {existing.name} (provider: {existing.ats_provider}, token: {existing.ats_board_token})")
            else:
                new_comp = Company(
                    id=str(uuid.uuid4()),
                    name=comp_data["name"],
                    slug=comp_data["slug"],
                    website_url=comp_data["website_url"],
                    careers_url=comp_data["careers_url"],
                    description=comp_data["description"],
                    company_stage=comp_data["company_stage"],
                    city=comp_data["city"],
                    state=comp_data["state"],
                    country=comp_data["country"],
                    ats_provider=comp_data["ats_provider"],
                    ats_board_token=comp_data["ats_board_token"],
                    verification_status=comp_data["verification_status"],
                    last_verified_at=now,
                    created_at=now,
                    updated_at=now
                )
                db.add(new_comp)
                print(f"Created verified company: {new_comp.name} (provider: {new_comp.ats_provider}, token: {new_comp.ats_board_token})")

        # Set ats_provider='manual' for all other companies without ats_provider
        all_companies = db.query(Company).all()
        for c in all_companies:
            if not c.ats_provider:
                c.ats_provider = "manual"
                print(f"Set {c.name} to ats_provider='manual' (Careers: {c.careers_url})")

        db.commit()
        print("Company ATS configurations successfully saved.")
    except Exception as e:
        db.rollback()
        print(f"Error seeding companies: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    seed_verified_companies()
