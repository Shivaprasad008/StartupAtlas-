from app.db.base import utcnow
from app.db.session import SessionLocal
from app.models.company import Company, CompanyIndustry, Industry
from app.models.company_locations import CompanyOfficeLocation
from app.utils.validators import slugify
from sqlalchemy import func

HYDERABAD_COMPANIES = [
    {
        "name": "Keyloop",
        "website_url": "https://www.keyloop.com",
        "careers_url": "https://jobs.lever.co/keyloop",
        "ats_provider": "lever",
        "ats_board_token": "keyloop",
        "industry": "SaaS",
        "stage_classification": "Listed / Mature",
        "locality": "Madhapur",
        "city": "Hyderabad",
        "district": "Hyderabad",
        "state": "Telangana",
        "complete_address": "Unit No. 902, 9th Floor, Building No. 12D, Raheja Mindspace, Madhapur, Hyderabad, Telangana 500081, India",
        "postal_code": "500081",
        "latitude": 17.4401,
        "longitude": 78.3802,
        "location_accuracy": "exact_building",
        "short_description": "Automotive retail SaaS platform powering dealerships and OEMs globally.",
    },
    {
        "name": "Zenoti",
        "website_url": "https://www.zenoti.com",
        "careers_url": "https://www.zenoti.com/careers",
        "industry": "SaaS",
        "stage_classification": "Unicorn / Scale-up",
        "locality": "Madhapur",
        "city": "Hyderabad",
        "district": "Hyderabad",
        "state": "Telangana",
        "latitude": 17.4435,
        "longitude": 78.3772,
        "location_accuracy": "approximate_locality",
        "short_description": "All-in-one cloud software platform for the salon, spa, and wellness industry.",
    },
    {
        "name": "Darwinbox",
        "website_url": "https://www.darwinbox.com",
        "careers_url": "https://www.darwinbox.com/careers",
        "industry": "HR Technology",
        "stage_classification": "Unicorn / Scale-up",
        "locality": "HITEC City",
        "city": "Hyderabad",
        "district": "Hyderabad",
        "state": "Telangana",
        "latitude": 17.4483,
        "longitude": 78.3808,
        "location_accuracy": "approximate_locality",
        "short_description": "Cloud-based Human Capital Management (HCM) platform for enterprise HR.",
    },
    {
        "name": "Zenwork",
        "website_url": "https://www.zenwork.com",
        "careers_url": "https://www.zenwork.com/careers",
        "industry": "FinTech",
        "stage_classification": "Series B-D",
        "locality": "Gachibowli",
        "city": "Hyderabad",
        "district": "Hyderabad",
        "state": "Telangana",
        "latitude": 17.4401,
        "longitude": 78.3489,
        "location_accuracy": "approximate_locality",
        "short_description": "Digital tax compliance and regulatory reporting FinTech platform.",
    },
    {
        "name": "Zaggle",
        "website_url": "https://www.zaggle.in",
        "careers_url": "https://www.zaggle.in/careers",
        "industry": "FinTech",
        "stage_classification": "Listed / Mature",
        "locality": "Nanakramguda",
        "city": "Hyderabad",
        "district": "Hyderabad",
        "state": "Telangana",
        "latitude": 17.4190,
        "longitude": 78.3413,
        "location_accuracy": "approximate_locality",
        "short_description": "SaaS FinTech platform for spend management, corporate cards, and rewards.",
    },
    {
        "name": "NxtWave",
        "website_url": "https://www.ccbp.in",
        "careers_url": "https://www.ccbp.in/careers",
        "industry": "EdTech",
        "stage_classification": "Series B-D",
        "locality": "Financial District",
        "city": "Hyderabad",
        "district": "Hyderabad",
        "state": "Telangana",
        "latitude": 17.4165,
        "longitude": 78.3426,
        "location_accuracy": "approximate_locality",
        "short_description": "EdTech platform transforming youth into skilled tech professionals.",
    },
    {
        "name": "Skyroot Aerospace",
        "website_url": "https://skyroot.in",
        "careers_url": "https://skyroot.in/careers",
        "industry": "DeepTech",
        "stage_classification": "Series B-D",
        "locality": "Shamshabad",
        "city": "Hyderabad",
        "district": "Rangareddy",
        "state": "Telangana",
        "latitude": 17.2403,
        "longitude": 78.4294,
        "location_accuracy": "approximate_locality",
        "short_description": "Private aerospace manufacturer building Vikram space launch vehicles.",
    },
    {
        "name": "Pi Datacenters",
        "website_url": "https://pidatacenters.com",
        "careers_url": "https://pidatacenters.com/careers",
        "industry": "Infrastructure",
        "stage_classification": "Series B-D",
        "locality": "Financial District",
        "city": "Hyderabad",
        "district": "Hyderabad",
        "state": "Telangana",
        "latitude": 17.4170,
        "longitude": 78.3440,
        "location_accuracy": "approximate_locality",
        "short_description": "Enterprise hyperscale data center and sovereign cloud infrastructure provider.",
    },
    {
        "name": "AdOnMo",
        "website_url": "https://adonmo.com",
        "careers_url": "https://adonmo.com/careers",
        "industry": "Advertising Technology",
        "stage_classification": "Seed / Series A",
        "locality": "Gachibowli",
        "city": "Hyderabad",
        "district": "Hyderabad",
        "state": "Telangana",
        "latitude": 17.4399,
        "longitude": 78.3490,
        "location_accuracy": "approximate_locality",
        "short_description": "Programmatic digital out-of-home (DOOH) advertising technology platform.",
    },
    {
        "name": "Equal Identity",
        "website_url": "https://equal.in",
        "careers_url": "https://equal.in/careers",
        "industry": "FinTech",
        "stage_classification": "Seed / Series A",
        "locality": "Madhapur",
        "city": "Hyderabad",
        "district": "Hyderabad",
        "state": "Telangana",
        "latitude": 17.4486,
        "longitude": 78.3908,
        "location_accuracy": "approximate_locality",
        "short_description": "Identity verification and consent-driven data sharing FinTech platform.",
    },
    {
        "name": "ekincare",
        "website_url": "https://www.ekincare.com",
        "careers_url": "https://www.ekincare.com/careers",
        "industry": "HealthTech",
        "stage_classification": "Series B-D",
        "locality": "HITEC City",
        "city": "Hyderabad",
        "district": "Hyderabad",
        "state": "Telangana",
        "latitude": 17.4474,
        "longitude": 78.3762,
        "location_accuracy": "approximate_locality",
        "short_description": "AI-powered corporate health benefits and preventive healthcare platform.",
    },
    {
        "name": "NephroPlus",
        "website_url": "https://www.nephroplus.com",
        "careers_url": "https://www.nephroplus.com/careers",
        "industry": "HealthTech",
        "stage_classification": "Series B-D",
        "locality": "Banjara Hills",
        "city": "Hyderabad",
        "district": "Hyderabad",
        "state": "Telangana",
        "latitude": 17.4156,
        "longitude": 78.4347,
        "location_accuracy": "approximate_locality",
        "short_description": "Dialysis care network delivering standardized clinical kidney care.",
    },
    {
        "name": "Recykal",
        "website_url": "https://www.recykal.com",
        "careers_url": "https://www.recykal.com/careers",
        "industry": "Circular Economy",
        "stage_classification": "Series B-D",
        "locality": "Gachibowli",
        "city": "Hyderabad",
        "district": "Hyderabad",
        "state": "Telangana",
        "latitude": 17.4420,
        "longitude": 78.3520,
        "location_accuracy": "approximate_locality",
        "short_description": "Digital circular economy marketplace connecting waste generators and recyclers.",
    },
    {
        "name": "BrightChamps",
        "website_url": "https://brightchamps.com",
        "careers_url": "https://brightchamps.com/careers",
        "industry": "EdTech",
        "stage_classification": "Series B-D",
        "locality": "Banjara Hills",
        "city": "Hyderabad",
        "district": "Hyderabad",
        "state": "Telangana",
        "latitude": 17.4126,
        "longitude": 78.4400,
        "location_accuracy": "approximate_locality",
        "short_description": "Live online learning platform teaching next-gen life skills to K-12 students.",
    },
]


def seed_hyderabad() -> dict:
    db = SessionLocal()
    created = 0
    updated = 0
    offices_upserted = 0
    try:
        for item in HYDERABAD_COMPANIES:
            comp = db.query(Company).filter(func.lower(Company.name) == item["name"].lower()).first()
            if not comp:
                comp = Company(
                    slug=slugify(item["name"]),
                    name=item["name"],
                    website_url=item["website_url"],
                    careers_url=item["careers_url"],
                    short_description=item["short_description"],
                    city=item["city"],
                    state=item["state"],
                    country="India",
                    verification_status="verified",
                    operating_status="active",
                    stage_classification=item["stage_classification"],
                    source_evidence="Mapping HYD directory snapshot (Dec 2026)",
                    source_url="https://startups.mapmyhyd.com/",
                    last_verified_at=utcnow(),
                )
                db.add(comp)
                db.flush()
                created += 1
            else:
                comp.website_url = comp.website_url or item["website_url"]
                comp.careers_url = comp.careers_url or item["careers_url"]
                comp.short_description = comp.short_description or item["short_description"]
                comp.stage_classification = comp.stage_classification or item["stage_classification"]
                comp.operating_status = "active"
                comp.verification_status = "verified"
                if not comp.source_evidence:
                    comp.source_evidence = "Mapping HYD directory snapshot (Dec 2026)"
                updated += 1

            if item.get("ats_provider"):
                comp.ats_provider = item["ats_provider"]
                comp.ats_board_token = item["ats_board_token"]

            ind_name = item["industry"]
            ind = db.query(Industry).filter(func.lower(Industry.name) == ind_name.lower()).first()
            if not ind:
                ind = Industry(name=ind_name, slug=slugify(ind_name))
                db.add(ind)
                db.flush()
            existing_ci = (
                db.query(CompanyIndustry)
                .filter(CompanyIndustry.company_id == comp.id, CompanyIndustry.industry_id == ind.id)
                .first()
            )
            if not existing_ci:
                db.add(CompanyIndustry(company_id=comp.id, industry_id=ind.id, is_primary=True))

            office = (
                db.query(CompanyOfficeLocation)
                .filter(
                    CompanyOfficeLocation.company_id == comp.id,
                    func.lower(CompanyOfficeLocation.city) == item["city"].lower(),
                )
                .first()
            )
            if not office:
                office = CompanyOfficeLocation(
                    company_id=comp.id,
                    office_name=f"{item['name']} ({item['locality']})",
                    office_type="headquarters",
                    locality=item["locality"],
                    city=item["city"],
                    district=item["district"],
                    state=item["state"],
                    complete_address=item.get("complete_address"),
                    postal_code=item.get("postal_code"),
                    latitude=item["latitude"],
                    longitude=item["longitude"],
                    location_accuracy=item["location_accuracy"],
                    source_url="https://startups.mapmyhyd.com/",
                    source_type="directory_verified",
                    verification_status="verified",
                    verified_at=utcnow(),
                    last_checked_at=utcnow(),
                )
                db.add(office)
                offices_upserted += 1
            else:
                office.locality = office.locality or item["locality"]
                office.district = office.district or item["district"]
                if item.get("complete_address"):
                    office.complete_address = item["complete_address"]
                if item["location_accuracy"] == "exact_building":
                    office.location_accuracy = "exact_building"
                    office.latitude = item["latitude"]
                    office.longitude = item["longitude"]
                offices_upserted += 1

        db.commit()
        return {"created": created, "updated": updated, "offices_upserted": offices_upserted}
    finally:
        db.close()


if __name__ == "__main__":
    print(seed_hyderabad())
