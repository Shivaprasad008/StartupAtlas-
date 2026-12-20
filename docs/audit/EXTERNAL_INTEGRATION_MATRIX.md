# External Integration Matrix (`EXTERNAL_INTEGRATION_MATRIX.md`)

**Audit Date:** 2026-12-20  
**Rule:** Integrations are classified strictly by code inspection and actual runtime configuration. Unconfigured or restricted portals are never marked operational.

| Integration | Category | Code Location | Status | Notes & Evidence |
| --- | --- | --- | --- | --- |
| **Greenhouse Job Board API** | Official ATS API | `backend/app/collectors/greenhouse.py` | **Implemented & Tested** | Public board API (`boards-api.greenhouse.io/v1/boards/{token}/jobs`). No key required. |
| **Lever Postings API** | Official ATS API | `backend/app/collectors/lever.py` | **Implemented & Tested** | Public postings API (`api.lever.co/v0/postings/{token}`). |
| **Ashby Job Board API** | Official ATS API | `backend/app/collectors/ashby.py` | **Implemented & Tested** | Public posting API (`api.ashbyhq.com/posting-api/job-board/{token}`). |
| **SmartRecruiters API** | Official ATS API | `backend/app/collectors/smartrecruiters.py` | **Implemented & Tested** | Public company postings API. |
| **Workable Jobs API** | Official ATS API | `backend/app/collectors/workable.py` | **Implemented & Tested** | Public Workable accounts API. |
| **Freshteam Careers Portal** | Official ATS API | `backend/app/collectors/freshteam.py` | **Implemented & Tested** | Public Freshteam job listings collector. |
| **Zoho Recruit Careers API** | Official ATS API | `backend/app/collectors/zoho_recruit.py` | **Implemented & Unit-Tested** | Normalizer unit-tested (`test_zoho_recruit_normalizer`); live org tokens depend on company portals. |
| **Adzuna Job Search API** | Aggregator API | `backend/app/collectors/adzuna.py`, `adzuna_sync_service.py` | **Implemented; Credentials Env-Dependent** | Requires `ADZUNA_APP_ID` & `ADZUNA_APP_KEY` in environment. |
| **Jooble Job Search API** | Aggregator API | `backend/app/collectors/jooble.py` | **Implemented; Missing Credentials** | `JoobleCollector` + `/admin/sources/jooble/sync` tested; `JOOBLE_API_KEY` not set in local env. |
| **Workday Career Portals** | ATS Portal | `backend/app/collectors/portal_adapters.py` | **Adapter Spec Only (Disabled)** | `permission_status = requires_partner_api`; disabled by default. |
| **Naukri, Indeed, Foundit, Shine, Apna, Internshala, Unstop, Cutshort, Instahyre, Hirist, IIMJobs, Wellfound** | Job Portals | `backend/app/collectors/portal_adapters.py` | **Awaiting API Permission / Partner Agreement (Disabled)** | Registered in `SOURCE_CONNECTOR_SPECS` with `is_enabled = False`; `POST /admin/sources/{key}/toggle` enforces HTTP `403` without partner authorization. No scraping/CAPTCHA bypass exists. |
| **Google Gemini / OpenAI / Ollama** | AI / LLM | `backend/app/services/llm_provider.py` | **Implemented; Credentials Env-Dependent** | Falls back cleanly when keys/local Ollama are unavailable; tested via mocked/deterministic unit tests. |
| **Gmail OAuth 2.0** | Email Approval | `backend/app/services/gmail_service.py`, `endpoints/gmail.py` | **Implemented; Credentials Env-Dependent** | Requires `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`. |
| **SMTP Notifications** | Status Email | `backend/app/services/notification_service.py` | **Implemented; Safe Fallback** | Dispatches via `SMTP_HOST` when set; otherwise logs `logged_no_smtp` and records in-app notifications. |
| **ATS Status Webhook** | Tracking Webhook | `backend/app/api/v1/endpoints/applications.py` (`/webhooks/ats`) | **Implemented & Tested** | Protected by `X-ATS-Webhook-Secret` (`ATS_WEBHOOK_SECRET`), verified in `test_ats_webhook_requires_secret_and_updates_status`. |
