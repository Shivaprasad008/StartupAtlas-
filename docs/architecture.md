# StartupJobs India — Architecture Overview

## 1. System Topology

StartupJobs India is structured with a decoupled, modular architecture:

```
[Browser Client]
       │
       ▼ (HTTP REST)
[Next.js Frontend] (Port 3000)
       │
       ▼ (HTTP /api/v1/*)
[FastAPI Backend] (Port 8000)
       ├── Repositories & Services
       ├── Ingestion & Deduplication
       ├── ATS Connectors (Greenhouse, Lever, Ashby)
       └── Database Session Pool
             │
             ▼
    [PostgreSQL / SQLite]
```

## 2. Key Separation of Responsibilities

1. **Frontend (`frontend/`)**:
   - Presentation, search experience, responsive layouts, filter sidebars.
   - Centralized typed API client (`src/services/api-client.ts`).
   - No direct database access or secret credentials in the client.

2. **Backend (`backend/`)**:
   - Repository-Service-Endpoint pattern.
   - Pydantic models for request/response serialization & validation.
   - Business rules, search aggregation, ATS feed normalization.
   - Admin authorization using secure API keys.

3. **Data Provenance & Collectors (`backend/app/collectors/`)**:
   - Source-specific modules for Greenhouse, Lever, Ashby, and company career pages.
   - Duplicate prevention using composite identifiers (normalized titles + canonical URLs + external job IDs).
   - Traceability of verified timestamps and original application URLs.
