# Database Setup & Migrations

StartupJobs India uses a normalized schema supporting both **PostgreSQL** (production) and **SQLite** (local development zero-friction setup).

## Setup with Docker PostgreSQL

```bash
# Start PostgreSQL database in Docker
docker compose up -d db

# Or run psql directly:
psql -U postgres -d startupatlas -f database/init/01_init.sql
psql -U postgres -d startupatlas -f database/seeds/01_industries.sql
```

## Running Alembic Migrations

From `backend/`:

```bash
alembic upgrade head
```
