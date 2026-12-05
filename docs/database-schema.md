# Database Schema Specification

## Entity Relationship Overview

```
companies ──< company_industries >── industries
   │
   ├──< jobs ──< job_verifications
   ├──< recruitment_contacts
   └──< source_records
```

## Tables & Indexes

### `companies`
- `id` (UUID PK): Unique internal company identifier.
- `slug` (Unique Index): URL-safe company identifier (e.g., `darwinbox`, `razorpay`).
- `name`: Official registered or trade name.
- `verification_status` (Index): `verified`, `unverified`, `stale`.
- `city`, `state` (Indexes): Geographic location fields for Indian cities.
- `careers_url`: Direct official careers portal.
- `office_address`: Verified headquarters address.

### `jobs`
- `id` (UUID PK): Unique job posting record.
- `company_id` (FK to companies.id): Company offering the vacancy.
- `fresher_eligible` (Index): Boolean flag when 0 experience or explicitly stated for fresh graduates.
- `status` (Index): `open`, `possibly_closed`, `closed`.
- `application_url`: Canonical URL directing candidates directly to the company's application page.
- `required_skills`: JSON array of validated required skills.

### `recruitment_contacts`
- Public recruitment email desks (e.g. `careers@swiggy.in`) and official recruitment contact links with source provenance.
