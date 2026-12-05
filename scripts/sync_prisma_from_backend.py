import sqlite3
import os
from datetime import datetime

script_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.dirname(script_dir)
backend_db = os.path.join(root_dir, "backend", "startupatlas.db")
prisma_db = os.path.join(root_dir, "startupjobs", "prisma", "dev.db")

print(f"Syncing from backend DB ({backend_db}) to Prisma DB ({prisma_db})...")

b_conn = sqlite3.connect(backend_db)
p_conn = sqlite3.connect(prisma_db)

b_cur = b_conn.cursor()
p_cur = p_conn.cursor()

def to_iso(dt_val):
    if not dt_val:
        return None
    s = str(dt_val).strip()
    if not s:
        return None
    if " " in s:
        s = s.replace(" ", "T")
    if not s.endswith("Z") and "+" not in s:
        s = s + "Z"
    return s

# 1. Clear existing in Prisma DB
p_cur.execute("DELETE FROM JobVerification")
p_cur.execute("DELETE FROM Job")
p_cur.execute("DELETE FROM CompanyIndustry")
p_cur.execute("DELETE FROM Company")
p_cur.execute("DELETE FROM Industry")
p_conn.commit()

# 2. Copy Industries
b_cur.execute("SELECT id, name, slug, description, parent_id, created_at, updated_at FROM industries")
industries = b_cur.fetchall()
print(f"Copying {len(industries)} industries...")
for ind in industries:
    p_cur.execute("""
        INSERT INTO Industry (id, name, slug, description, parentId, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (ind[0], ind[1], ind[2], ind[3], ind[4], to_iso(ind[5]) or '2026-01-01T00:00:00Z', to_iso(ind[6]) or '2026-01-01T00:00:00Z'))
p_conn.commit()

# 3. Copy Companies
b_cur.execute("SELECT id, slug, name, alt_names, website_url, logo_url, short_description, description, product_name, product_description, business_model, company_stage, employee_range, founded_year, city, state, country, office_address, latitude, longitude, map_url, careers_url, contact_page_url, linkedin_url, twitter_url, verification_status, last_verified_at, source_url, source_notes, created_at, updated_at, deleted_at FROM companies")
companies = b_cur.fetchall()
print(f"Copying {len(companies)} companies...")

for c in companies:
    p_cur.execute("""
        INSERT INTO Company (
            id, slug, name, altNames, websiteUrl, logoUrl, shortDescription, description,
            productName, productDescription, businessModel, companyStage, employeeRange,
            foundedYear, city, state, country, officeAddress, latitude, longitude, mapUrl,
            careersUrl, contactPageUrl, linkedinUrl, twitterUrl, verificationStatus,
            lastVerifiedAt, sourceUrl, sourceNotes, createdAt, updatedAt, deletedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7],
        c[8], c[9], c[10], c[11], c[12], c[13], c[14], c[15],
        c[16], c[17], c[18], c[19], c[20], c[21], c[22], c[23],
        c[24], c[25] or 'verified', to_iso(c[26]), c[27], c[28],
        to_iso(c[29]) or '2026-01-01T00:00:00Z',
        to_iso(c[30]) or '2026-01-01T00:00:00Z',
        to_iso(c[31])
    ))
p_conn.commit()

# 4. Copy CompanyIndustry links
b_cur.execute("SELECT id, company_id, industry_id, is_primary FROM company_industries")
ci_links = b_cur.fetchall()
print(f"Copying {len(ci_links)} company-industry links...")
for ci in ci_links:
    p_cur.execute("""
        INSERT INTO CompanyIndustry (id, companyId, industryId, isPrimary)
        VALUES (?, ?, ?, ?)
    """, (ci[0], ci[1], ci[2], bool(ci[3])))
p_conn.commit()

# 5. Copy Jobs
b_cur.execute("SELECT id, company_id, external_job_id, source_platform, title, department, role_category, description, responsibilities, required_qualifications, preferred_qualifications, required_skills, preferred_skills, experience_min, experience_max, experience_label, fresher_eligible, internship_eligible, employment_type, work_mode, city, state, country, location_text, salary_min, salary_max, salary_currency, salary_period, posted_at, application_deadline, first_seen_at, last_seen_at, last_verified_at, application_url, source_url, status, data_confidence, created_at, updated_at, deleted_at, verification_status, lifecycle_status, consecutive_missing_syncs, source_status, expired_at, expiration_reason FROM jobs")
jobs = b_cur.fetchall()
print(f"Copying {len(jobs)} jobs...")

for j in jobs:
    v_status = j[40] # verification_status
    status = j[35]   # status
    lifecycle_status = j[41] or "live"
    consecutive_missing = j[42] or 0
    source_status = j[43] or "active"
    expired_at = to_iso(j[44])
    expiration_reason = j[45]

    if v_status == "Link Error":
        status = "closed"
        lifecycle_status = "expired"
    elif v_status == "Needs Reverification":
        status = "possibly_closed"

    p_cur.execute("""
        INSERT INTO Job (
            id, companyId, externalJobId, sourcePlatform, title, department, roleCategory,
            description, responsibilities, requiredQualifications, preferredQualifications,
            requiredSkills, preferredSkills, experienceMin, experienceMax, experienceLabel,
            fresherEligible, internshipEligible, employmentType, workMode, city, state,
            country, locationText, salaryMin, salaryMax, salaryCurrency, salaryPeriod,
            postedAt, applicationDeadline, firstSeenAt, lastSeenAt, lastVerifiedAt,
            applicationUrl, sourceUrl, status, dataConfidence, createdAt, updatedAt, deletedAt,
            lifecycleStatus, consecutiveMissingSyncs, sourceStatus, expiredAt, expirationReason
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        j[0], j[1], j[2], j[3], j[4], j[5], j[6], j[7], j[8], j[9], j[10],
        j[11], j[12], j[13], j[14], j[15],
        bool(j[16]) if j[16] is not None else None,
        bool(j[17]) if j[17] is not None else None,
        j[18], j[19], j[20], j[21],
        j[22], j[23], j[24], j[25], j[26], j[27],
        to_iso(j[28]), to_iso(j[29]),
        to_iso(j[30]) or '2026-01-01T00:00:00Z',
        to_iso(j[31]) or '2026-01-01T00:00:00Z',
        to_iso(j[32]),
        j[33], j[34], status or 'open', j[36],
        to_iso(j[37]) or '2026-01-01T00:00:00Z',
        to_iso(j[38]) or '2026-01-01T00:00:00Z',
        to_iso(j[39]),
        lifecycle_status, consecutive_missing, source_status, expired_at, expiration_reason
    ))

p_conn.commit()

b_conn.close()
p_conn.close()
print("Synchronization from backend to Prisma DB completed successfully!")
