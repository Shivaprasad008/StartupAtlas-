# ⚡ StartupJobs India — All-in-One Startup & Job Discovery Platform

A full-stack, decoupled platform connecting candidates with verified Indian startups and real job opportunities directly from official career pages.

---

## 🏛️ System Architecture

StartupJobs India is architected into completely separate frontend and backend tiers:

```
startupjobs-india/
├── frontend/               # Next.js 14 (App Router) + TypeScript + Tailwind CSS
├── backend/                # Python FastAPI + SQLAlchemy + Alembic + Pydantic
├── database/               # PostgreSQL schema & initialization SQL scripts
├── data/                   # Verified CSV import templates & datasets
│   └── templates/
│       ├── companies.csv   # 25+ real verified Indian startups
│       └── jobs.csv        # 30+ verified open tech jobs (fresher & experienced)
├── scripts/                # CLI data import and URL freshness verification scripts
├── docs/                   # Architecture, API & Data Integrity Documentation
└── docker-compose.yml      # Orchestration for PostgreSQL, Backend & Frontend
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- Python 3.10+
- Node.js 18+ and npm
- (Optional) Docker for PostgreSQL

---

### Step 1: Start the Backend (FastAPI)

1. Open a terminal and navigate to `backend/`:
   ```bash
   cd backend
   ```

2. Create and activate a virtual environment:
   - **Windows (PowerShell)**:
     ```powershell
     python -m venv .venv
     .venv\Scripts\Activate.ps1
     ```
   - **Linux / macOS**:
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```

3. Install backend dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Populate initial database with verified Indian startups & jobs:
   ```bash
   python ../scripts/import_companies.py
   python ../scripts/import_jobs.py
   ```

5. Run the FastAPI dev server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   *FastAPI will start at `http://localhost:8000`. Interactive OpenAPI documentation is available at `http://localhost:8000/docs`.*

---

### Step 2: Start the Frontend (Next.js)

1. Open a second terminal and navigate to `frontend/`:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the Next.js development server:
   ```bash
   npm run dev
   ```
   *Frontend is live at `http://localhost:3000`.*

---

## 🐳 Quick Start with Docker Compose

To run the entire full-stack application (PostgreSQL + FastAPI + Next.js) with a single command:

```bash
docker compose up --build
```

- **Frontend**: `http://localhost:3000`
- **Backend API & Swagger Docs**: `http://localhost:8000/docs`
- **PostgreSQL Database**: `localhost:5432`

---

## 🔑 Admin Console & CSV Import

1. Visit `http://localhost:3000/admin`.
2. Enter the Admin Secret Key:
   ```
   startupatlas-admin-secret-2026
   ```
3. Use the **CSV Import Wizard**:
   - Select either **Companies CSV** or **Jobs CSV**.
   - Check **Dry Run Mode** to preview rows, validate required fields, and detect duplicates without altering data.
   - Uncheck Dry Run to commit rows into the database.

---

## 🧪 Testing

Run backend tests using `pytest`:

```bash
cd backend
pytest
```

---

## 🛡️ Data Ethics & Transparency Guidelines

- **No Fabricated Vacancies**: Only real opportunities confirmed via official ATS feeds (Greenhouse, Lever, Ashby) or company career portals are indexed.
- **Fresher Verification**: Only positions explicitly welcoming 0-1 years of experience or university graduates receive the &ldquo;Fresher Friendly&rdquo; badge.
- **Direct Application Links**: All application buttons route directly to the official company careers portal.
