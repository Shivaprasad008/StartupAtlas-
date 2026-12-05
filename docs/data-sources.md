# Data Sources & Ingestion Integrity

## Ethical Data Guidelines & Provenance

StartupJobs India strictly enforces source provenance and ethical data collection:
1. **No Guessing or Fabricating Data**: Never invent recruiter personal emails, fake salaries, or synthetic vacancies as real data.
2. **Official ATS APIs**:
   - **Greenhouse Job Board API**: `https://boards-api.greenhouse.io/v1/boards/{token}/jobs` (Publicly offered by Greenhouse for company careers integration).
   - **Lever Postings API**: `https://api.lever.co/v0/postings/{site}` (Public job listing feed).
   - **Ashby Job Postings API**: `https://api.ashbyhq.com/posting-api/job-board/{org}` (Public company job board feed).
3. **Government & Public Directories**:
   - **Startup India** (`https://www.startupindia.gov.in/`): Used for entity discovery and sector/hub taxonomy.
4. **Primary Company Portals**:
   - Official careers pages and recruitment contact pages are treated as the single source of truth.
5. **Freshness Tracking**:
   - Each job records `last_verified_at` and `last_seen_at`.
   - Records past 30 days without re-confirmation are surfaced as `unverified` or `stale`.
