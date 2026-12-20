# Project Architecture & Production Readiness (`PROJECT_ARCHITECTURE.md`)

**Repository:** `https://github.com/Shivaprasad008/StartupAtlas-`  
**Canonical Directories:** `frontend/` (Next.js 14 App Router, 81 source files, 21 routes) and `backend/` (FastAPI + SQLAlchemy, 96 app files, 10 test files, 110 OpenAPI paths across 14 routers).  
**Note on `startupjobs/`:** Not tracked in this Git repository (`main`); only `frontend/` and `backend/` are canonical.

## 1. Core Modules
- **Discovery & Directory (`companies`, `jobs`, `locations`, `industries`, `stats`):** India-wide startup directory, 36 States/UTs DPIIT benchmarks, 7 verification categories, company-diverse featured jobs (`/jobs/featured`), and accurate SQL-backed `/stats`.
- **Multi-Source Aggregation (`collectors/`, `services/multi_source_ingestion_service.py`, `services/startup_eligibility_service.py`):** Public ATS collectors (Greenhouse, Lever, Ashby, SmartRecruiters, Workable, Freshteam, Zoho Recruit), Adzuna & Jooble aggregators, and disabled-by-default restricted portal adapters (Naukri, Indeed, etc.) with startup-only filtering and cross-source deduplication.
- **Resume AI & Matching (`resumes`, `ai`, `matching_service.py`):** Guest & authenticated PDF/DOCX/TXT upload, skill/education/experience extraction, weighted explainable job matching, and conversational career agent.
- **Application Tracking (`applications`, `notification_service.py`, `gmail_service.py`):** 12-status lifecycle, `ApplicationStatusEvent` audit trail, external ATS confirmation flow, role-restricted employer/admin updates, ATS webhook, Gmail approval workflow, and in-app + SMTP notifications.
- **Admin Operations (`admin.py`, `frontend/src/app/admin/page.tsx`):** Protected globally by `verify_admin_key` (`X-Admin-Key`), covering verification, broken-link audits, CSV imports, source registry, candidate startup review queue, and application status updates.

## 2. Final Production Readiness Decision
**Status:** **NOT READY** (for external production launch until deployment & security items below are addressed; **locally functional and tested**).

**Blocking / High-Priority Reasons:**
1. **SA-001 (Critical):** Both configured Render URLs (`startupatlas-duvf.onrender.com/health` and `startupatlas-frontend-shiva.onrender.com`) currently return HTTP `404`.
2. **SA-002 (High):** `npm audit --omit=dev` flags 2 vulnerabilities (`1 critical`, `1 high`) in `next@14.2.35`.
3. **SA-003 (High):** Local SQLite + local disk resume storage (`backend/storage/resumes/`) must be configured with managed PostgreSQL + persistent/object storage for production.
