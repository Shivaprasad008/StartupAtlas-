import sqlite3
import os

script_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.dirname(script_dir)
backend_db = os.path.join(root_dir, "backend", "startupatlas.db")
prisma_db = os.path.join(root_dir, "startupjobs", "prisma", "dev.db")

def add_col_if_not_exists(cursor, table, col_name, col_type):
    cursor.execute(f"PRAGMA table_info({table})")
    cols = [info[1] for info in cursor.fetchall()]
    if col_name not in cols:
        print(f"Adding column {col_name} to {table}...")
        cursor.execute(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_type}")
    else:
        print(f"Column {col_name} already exists in {table}")

print("--- Migrating backend/startupatlas.db ---")
conn = sqlite3.connect(backend_db)
cur = conn.cursor()

# jobs table
add_col_if_not_exists(cur, "jobs", "lifecycle_status", "VARCHAR(50) DEFAULT 'live'")
add_col_if_not_exists(cur, "jobs", "consecutive_missing_syncs", "INTEGER DEFAULT 0")
add_col_if_not_exists(cur, "jobs", "source_status", "VARCHAR(50)")
add_col_if_not_exists(cur, "jobs", "expired_at", "DATETIME")
add_col_if_not_exists(cur, "jobs", "expiration_reason", "VARCHAR(200)")

# sync_runs table
add_col_if_not_exists(cur, "sync_runs", "records_expired", "INTEGER DEFAULT 0")
add_col_if_not_exists(cur, "sync_runs", "queries_completed", "INTEGER DEFAULT 0")
add_col_if_not_exists(cur, "sync_runs", "pages_fetched", "INTEGER DEFAULT 0")
add_col_if_not_exists(cur, "sync_runs", "details", "TEXT")

conn.commit()
conn.close()

print("\n--- Migrating startupjobs/prisma/dev.db ---")
conn2 = sqlite3.connect(prisma_db)
cur2 = conn2.cursor()

add_col_if_not_exists(cur2, "Job", "lifecycleStatus", "TEXT DEFAULT 'live'")
add_col_if_not_exists(cur2, "Job", "consecutiveMissingSyncs", "INTEGER DEFAULT 0")
add_col_if_not_exists(cur2, "Job", "sourceStatus", "TEXT")
add_col_if_not_exists(cur2, "Job", "expiredAt", "DATETIME")
add_col_if_not_exists(cur2, "Job", "expirationReason", "TEXT")

conn2.commit()
conn2.close()

print("\nLifecycle columns migration finished successfully!")
