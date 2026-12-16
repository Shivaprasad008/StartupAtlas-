import os
from typing import List, Optional
from pydantic_settings import BaseSettings

_DEFAULT_DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "startupatlas.db"))
_DEFAULT_DB_URL = f"sqlite:///{_DEFAULT_DB_PATH.replace(os.sep, '/')}"

class Settings(BaseSettings):
    PROJECT_NAME: str = "StartupJobs India API"
    VERSION: str = "1.0.0"
    API_V1_PREFIX: str = "/api/v1"
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", _DEFAULT_DB_URL)
    
    # Security
    ADMIN_API_KEY: str = os.getenv("ADMIN_API_KEY", "startupatlas-admin-secret-2026")
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "startupjobs-india-super-secret-key-2026-prod-secure")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # CORS (never use wildcard '*' with allow_credentials=True)
    FRONTEND_URL: Optional[str] = os.getenv("FRONTEND_URL", None)
    CORS_ORIGINS: List[str] = [
        o for o in ["http://localhost:3000", "http://127.0.0.1:3000", os.getenv("FRONTEND_URL", "")] if o
    ]
    
    # Environment
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    DEBUG: bool = os.getenv("DEBUG", "True").lower() in ("true", "1")

    # Adzuna Provider Configuration
    ADZUNA_APP_ID: Optional[str] = os.getenv("ADZUNA_APP_ID", None)
    ADZUNA_APP_KEY: Optional[str] = os.getenv("ADZUNA_APP_KEY", None)
    ADZUNA_COUNTRY: str = os.getenv("ADZUNA_COUNTRY", "in")
    ADZUNA_ENABLED: bool = os.getenv("ADZUNA_ENABLED", "true").lower() in ("true", "1")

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

settings = Settings()
