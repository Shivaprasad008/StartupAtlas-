import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.logging import setup_logging, logger
from app.api.v1.router import api_router
from app.db.base import Base
from app.db.session import engine, SessionLocal
from app.models.source import DataSource
from app.workers.scheduler import scheduler

from sqlalchemy import inspect, text

def _ensure_schema_columns():
    """Safely add new columns to existing SQLite/SQL tables if missing."""
    migrations = {
        "ai_conversations": [
            ("category", "VARCHAR(60) DEFAULT 'all' NOT NULL"),
            ("is_archived", "BOOLEAN DEFAULT 0 NOT NULL"),
            ("resume_id", "VARCHAR(36)"),
        ],
        "users": [
            ("signup_method", "VARCHAR(40) DEFAULT 'Unknown' NOT NULL"),
            ("registration_source", "VARCHAR(60) DEFAULT 'Unknown' NOT NULL"),
            ("campaign_attribution", "VARCHAR(200)"),
            ("email_verified", "BOOLEAN DEFAULT 0 NOT NULL"),
            ("account_status", "VARCHAR(30) DEFAULT 'active' NOT NULL"),
            ("last_login_at", "DATETIME"),
        ],
        "job_applications": [
            ("application_status", "VARCHAR(50) DEFAULT 'ready_to_apply' NOT NULL"),
            ("status_updated_at", "DATETIME"),
            ("status_source", "VARCHAR(50)"),
            ("external_confirmed_at", "DATETIME"),
            ("employer_viewed_at", "DATETIME"),
            ("user_status", "VARCHAR(50)"),
            ("interview_date", "VARCHAR(100)"),
            ("follow_up_date", "VARCHAR(100)"),
            ("notes", "TEXT"),
        ],
        "companies": [
            ("dpiit_recognition_status", "VARCHAR(50) DEFAULT 'NOT_VERIFIED' NOT NULL"),
            ("job_availability", "VARCHAR(50) DEFAULT 'VERIFICATION REQUIRED' NOT NULL"),
            ("hiring_source", "VARCHAR(500)"),
            ("last_job_check", "DATETIME"),
            ("founders", "VARCHAR(500)"),
            ("source_workbooks_json", "TEXT"),
            ("legal_name", "VARCHAR(250)"),
            ("cin", "VARCHAR(30)"),
            ("dpiit_number", "VARCHAR(50)"),
            ("operating_status", "VARCHAR(40) DEFAULT 'active' NOT NULL"),
            ("stage_classification", "VARCHAR(60)"),
            ("source_evidence", "TEXT"),
        ],
    }
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())
    with engine.begin() as conn:
        for table, cols in migrations.items():
            if table not in existing_tables:
                continue
            existing_cols = {c["name"] for c in inspector.get_columns(table)}
            for col_name, col_def in cols:
                if col_name not in existing_cols:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}"))


try:
    Base.metadata.create_all(bind=engine)
    _ensure_schema_columns()
except Exception:
    pass


# Auto-create tables on startup (with graceful fallback if using Alembic)
@asynccontextmanager
async def lifespan(app: FastAPI):
    setup_logging()
    logger.info("Initializing database tables...")
    Base.metadata.create_all(bind=engine)
    try:
        _ensure_schema_columns()
    except Exception as e:
        logger.warning(f"Schema column check warning: {e}")
    
    # Initialize default data sources if not present
    db = SessionLocal()
    try:
        from app.services.research_import_service import reconcile_company_hiring_statuses
        reconcile_company_hiring_statuses(db)
    except Exception as e:
        logger.warning(f"Hiring status reconciliation warning: {e}")
        db.rollback()
    try:
        default_sources = [
            ("Adzuna Job Search API", "public_api", "https://api.adzuna.com/v1/api/jobs/in/search"),
            ("Greenhouse Job Board API", "ats_api", "https://boards-api.greenhouse.io/v1/boards"),
            ("Lever Postings API", "ats_api", "https://api.lever.co/v0/postings"),
            ("Ashby Job Board API", "ats_api", "https://api.ashbyhq.com/posting-api/job-board"),
            ("Freshteam Careers Portal", "ats_api", "https://*.freshteam.com/jobs"),
            ("SmartRecruiters API", "ats_api", "https://api.smartrecruiters.com/v1/companies"),
            ("Workable Jobs API", "ats_api", "https://apply.workable.com/api/v3/accounts"),
            ("Zoho Recruit Careers API", "ats_api", "https://*.zohorecruit.in/recruit/v2/public/Job_Openings"),
            ("Startup India Directory", "government_portal", "https://www.startupindia.gov.in"),
            ("Data.gov.in DPIIT Datasets", "government_open_data", "https://data.gov.in"),
            ("T-Hub Hyderabad", "incubator_portal", "https://www.t-hub.co"),
            ("WE Hub Telangana", "incubator_portal", "https://wehub.telangana.gov.in"),
            ("Kerala Startup Mission", "state_startup_portal", "https://startups.startupmission.in"),
            ("Startup Karnataka", "state_startup_portal", "https://startupkarnataka.org"),
            ("Startup Tamil Nadu", "state_startup_portal", "https://startuptn.in"),
            ("Maharashtra State Innovation Society", "state_startup_portal", "https://msins.in"),
            ("i-Hub Gujarat", "state_startup_portal", "https://ihubgujarat.in"),
            ("Startup UP / Invest UP", "state_startup_portal", "https://startupmission.up.gov.in"),
            ("Mapping HYD Directory", "web_directory", "https://startups.mapmyhyd.com"),
            ("Chayan Career Directory", "web_directory", "https://getchayan.com/career-pages-of-companies-in-india/"),
            ("CSV Manual Uploads", "csv_import", None)
        ]
        for name, src_type, base_url in default_sources:
            existing = db.query(DataSource).filter(DataSource.name == name).first()
            if not existing:
                db.add(DataSource(name=name, source_type=src_type, base_url=base_url))
        db.commit()
    except Exception as e:
        logger.warning(f"Default sources initialization skipped: {e}")
        db.rollback()
    finally:
        db.close()

    # Start automated background daily sync scheduler
    scheduler_task = asyncio.create_task(scheduler.start())

    logger.info("StartupAtlas India API is ready.")
    yield
    logger.info("Shutting down StartupAtlas India API...")
    scheduler.stop()
    scheduler_task.cancel()

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="The Indian Startup Discovery and Jobs Platform API",
    openapi_url=f"{settings.API_V1_PREFIX}/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API v1 router
app.include_router(api_router, prefix=settings.API_V1_PREFIX)

@app.get("/health", tags=["health"])
def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION
    }
