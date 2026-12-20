# Test Evidence & Baseline Report (`TEST_EVIDENCE.md`)

**Audit Date:** 2026-12-20  
**Branch:** `start-up-Jobs-fork-20261216-2129-7f19ba18` (`681ba00`)

## 1. Backend Verification
| Check | Command | Directory | Result |
| --- | --- | --- | --- |
| Python Bytecode Compile | `python -m compileall -q app` | `backend/` | **PASS** (exit code `0`) |
| Pyright Type Check | `npx --yes pyright --pythonpath "...\.venv\Scripts\python.exe" app tests` | `backend/` | **PASS** (`0 errors, 0 warnings, 0 informations`) |
| Pytest Suite | `python -m pytest -q` | `backend/` | **PASS** (`40 passed, 0 failed`, `113 warnings`) |

### Backend Test Files Executed (`10` test files, `40` tests)
- `tests/test_adzuna_pipeline.py`
- `tests/test_ai_platform.py`
- `tests/test_api.py`
- `tests/test_application_tracking.py`
- `tests/test_multi_source_aggregation.py`
- `tests/test_nationwide_and_diversity.py`
- `tests/test_pan_india_coverage.py`
- `tests/test_resume_discovery.py`
- `tests/test_verification.py`

## 2. Frontend Verification
| Check | Command | Directory | Result |
| --- | --- | --- | --- |
| TypeScript Check | `npx tsc --noEmit` | `frontend/` | **PASS** (`0 errors`, exit code `0`) |
| Next.js Production Build | `npm run build` | `frontend/` | **PASS** (`21/21` routes compiled, exit code `0`) |
| ESLint (`npm run lint`) | `npx eslint ...` / `npm run lint` | `frontend/` | **BLOCKED (Interactive Setup)** — no `.eslintrc.json` / `eslint.config.*` in `frontend/` |
| Security Audit | `npm audit --omit=dev` | `frontend/` | **WARN** — `2` vulnerabilities (`1 critical`, `1 high` in `next@14.2.35`) |

## 3. Live Local Server Verification (`127.0.0.1:8001` & `localhost:3001`)
- `GET http://localhost:3001/` → `200`
- `GET http://localhost:3001/companies` → `200`
- `GET http://localhost:3001/admin` → `200`
- `GET http://localhost:3001/dashboard/applications` → `200`
- `GET http://localhost:3001/ai-agent/recommendations` → `307` (redirects to `/dashboard/applications`)
- `GET http://127.0.0.1:8001/api/v1/stats` → `200` (`total_companies: 216`, `verified_companies: 40`, `companies_hiring: 3`, `total_open_jobs: 219`, `verified_open_jobs: 50`, `fresher_jobs: 7`, `total_cities: 12`, `states_covered: 9`)
- `GET http://127.0.0.1:8001/api/v1/jobs/featured?limit=12` → `200` (`10` roles across `5` distinct companies, max `2`/company, no adjacent duplicates)
- `GET http://127.0.0.1:8001/api/v1/admin/sources/registry` → `200` (`22` connectors, `0` pending)

## 4. Production Render Endpoint Probe
- `GET https://startupatlas-duvf.onrender.com/health` → `404`
- `GET https://startupatlas-frontend-shiva.onrender.com` → `404`
