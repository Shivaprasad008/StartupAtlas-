import json
import os
from typing import List, Optional
from pydantic import model_validator
from pydantic_settings import BaseSettings

_DEFAULT_DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "startupatlas.db"))
_DEFAULT_DB_URL = f"sqlite:///{_DEFAULT_DB_PATH.replace(os.sep, '/')}"
_DEV_ADMIN_KEY = "startupatlas-admin-secret-2026"
_DEV_JWT_SECRET = "startupjobs-india-super-secret-key-2026-prod-secure"


def _build_cors_origins() -> List[str]:
    origins = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "https://startupatlas-frontend-shiva.onrender.com",
    ]
    frontend_url = os.getenv("FRONTEND_URL", "").strip()
    if frontend_url:
        origins.append(frontend_url.rstrip("/"))
    raw_cors = os.getenv("CORS_ORIGINS", "").strip()
    if raw_cors:
        try:
            parsed = json.loads(raw_cors)
            if isinstance(parsed, list):
                origins.extend(str(item).strip().rstrip("/") for item in parsed if item)
        except Exception:
            origins.extend(item.strip().rstrip("/") for item in raw_cors.split(",") if item.strip())
    deduped: List[str] = []
    for origin in origins:
        if origin and origin != "*" and origin not in deduped:
            deduped.append(origin)
    return deduped

class Settings(BaseSettings):
    PROJECT_NAME: str = "StartupJobs India API"
    VERSION: str = "1.0.0"
    API_V1_PREFIX: str = "/api/v1"
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", _DEFAULT_DB_URL)
    
    # Security
    ADMIN_API_KEY: str = os.getenv("ADMIN_API_KEY", _DEV_ADMIN_KEY)
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", _DEV_JWT_SECRET)
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # CORS (never use wildcard '*' with allow_credentials=True)
    CORS_ORIGINS: List[str] = _build_cors_origins()
    
    # Environment
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    DEBUG: bool = os.getenv("DEBUG", "True").lower() in ("true", "1")

    # Adzuna Provider Configuration
    ADZUNA_APP_ID: Optional[str] = os.getenv("ADZUNA_APP_ID", None)
    ADZUNA_APP_KEY: Optional[str] = os.getenv("ADZUNA_APP_KEY", None)
    ADZUNA_COUNTRY: str = os.getenv("ADZUNA_COUNTRY", "in")
    ADZUNA_ENABLED: bool = os.getenv("ADZUNA_ENABLED", "true").lower() in ("true", "1")

    # Jooble Provider Configuration
    JOOBLE_API_KEY: Optional[str] = os.getenv("JOOBLE_API_KEY", None)
    JOOBLE_ENABLED: bool = os.getenv("JOOBLE_ENABLED", "true").lower() in ("true", "1")

    # Job Synchronization & Scheduler
    JOB_SYNC_TIMEZONE: str = os.getenv("JOB_SYNC_TIMEZONE", "Asia/Kolkata")
    JOB_SYNC_ENABLED: bool = os.getenv("JOB_SYNC_ENABLED", "true").lower() in ("true", "1")
    JOB_SYNC_HOUR_IST: int = int(os.getenv("JOB_SYNC_HOUR_IST", "3"))

    # AI / LLM Configuration
    GEMINI_API_KEY: Optional[str] = os.getenv("GEMINI_API_KEY", None)
    OPENAI_API_KEY: Optional[str] = os.getenv("OPENAI_API_KEY", None)
    OLLAMA_BASE_URL: str = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
    OLLAMA_MODEL: str = os.getenv("OLLAMA_MODEL", "qwen3:4b")

    # Gmail OAuth 2.0 Configuration
    GOOGLE_CLIENT_ID: Optional[str] = os.getenv("GOOGLE_CLIENT_ID", None)
    GOOGLE_CLIENT_SECRET: Optional[str] = os.getenv("GOOGLE_CLIENT_SECRET", None)
    GOOGLE_REDIRECT_URI: str = os.getenv("GOOGLE_REDIRECT_URI", "http://localhost:8001/api/v1/gmail/callback")
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:3000")

    # Transactional Status Email (SMTP) & ATS Webhook Secret
    SMTP_HOST: Optional[str] = os.getenv("SMTP_HOST", None)
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER: Optional[str] = os.getenv("SMTP_USER", None)
    SMTP_PASSWORD: Optional[str] = os.getenv("SMTP_PASSWORD", None)
    SMTP_FROM_EMAIL: str = os.getenv("SMTP_FROM_EMAIL", "notifications@startupatlas.in")
    ATS_WEBHOOK_SECRET: Optional[str] = os.getenv("ATS_WEBHOOK_SECRET", None)

    # Google Maps Platform (Server-side Geocoding & Places)
    GOOGLE_MAPS_API_KEY: Optional[str] = os.getenv("GOOGLE_MAPS_API_KEY", None)

    # Token Encryption & Resume Storage
    TOKEN_ENCRYPTION_KEY: Optional[str] = os.getenv("TOKEN_ENCRYPTION_KEY", None)
    RESUME_UPLOAD_DIR: str = os.getenv(
        "RESUME_UPLOAD_DIR",
        os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "storage", "resumes")),
    )
    MAX_RESUME_SIZE_MB: int = int(os.getenv("MAX_RESUME_SIZE_MB", "5"))
    
    model_config = {
        "env_file": ".env",
        "extra": "ignore"
    }

    @model_validator(mode="after")
    def validate_production_secrets(self) -> "Settings":
        if self.ENVIRONMENT.strip().lower() == "production":
            if self.JWT_SECRET_KEY == _DEV_JWT_SECRET or len(self.JWT_SECRET_KEY.strip()) < 32:
                raise ValueError(
                    "JWT_SECRET_KEY must be set to a strong (>=32 chars) secret in production."
                )
            if self.ADMIN_API_KEY == _DEV_ADMIN_KEY or len(self.ADMIN_API_KEY.strip()) < 16:
                raise ValueError(
                    "ADMIN_API_KEY must be set to a strong (>=16 chars) secret in production."
                )
        return self

settings = Settings()
