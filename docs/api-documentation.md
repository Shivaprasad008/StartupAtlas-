# REST API Documentation

Base URL: `http://localhost:8000/api/v1`
Interactive Swagger Docs: `http://localhost:8000/docs`

## Public Endpoints

### 1. Companies
- `GET /companies`: Query and filter startups by industry, city, stage, or open jobs.
- `GET /companies/{slug}`: Detailed company profile with verified product info, office location, and web links.
- `GET /companies/{slug}/jobs`: Verified active vacancies for a startup.
- `GET /companies/{slug}/contacts`: Public hiring contacts and careers contact pages.

### 2. Jobs
- `GET /jobs`: Filter published job opportunities with `q`, `role_category`, `experience_level`, `fresher_only=true`, `work_mode`, `city`, `skill`.
- `GET /jobs/{id}`: Full job specification with canonical application URL and skills.

### 3. Aggregations & Discovery
- `GET /industries`: Indian startup sectors with company counts.
- `GET /locations`: Top Indian cities (Bengaluru, Hyderabad, Pune, Mumbai, Delhi-NCR, Chennai) with company and job statistics.
- `GET /search`: Unified real-time search across startups and open positions.
- `GET /stats`: Live database-backed metrics (verified startups, active jobs, fresher roles, cities).

## Admin Endpoints (Requires `x-admin-key` Header)
- `POST /admin/companies`: Create or update company.
- `POST /admin/jobs`: Post a verified job opening.
- `POST /admin/import/companies`: Upload CSV with dry-run preview and row-level validation.
- `POST /admin/import/jobs`: Upload Jobs CSV with company linkage and deduplication.
- `POST /admin/sync/{source_id}`: Trigger ATS feed synchronization.
- `GET /admin/sync-runs`: History and audit logs of sync runs.
