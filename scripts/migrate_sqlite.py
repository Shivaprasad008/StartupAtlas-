import sqlite3
import os

db_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend", "startupatlas.db"))
print(f"Connecting to database at {db_path}...")

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

def get_columns(table_name):
    cursor.execute(f"PRAGMA table_info({table_name});")
    return [col[1] for col in cursor.fetchall()]

def add_column_if_missing(table, col_name, col_type):
    cols = get_columns(table)
    if col_name not in cols:
        print(f"Adding column '{col_name}' to table '{table}'...")
        cursor.execute(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_type};")
        conn.commit()
    else:
        print(f"Column '{col_name}' already exists in '{table}'.")

# 1. Check companies table
add_column_if_missing("companies", "source_health", "VARCHAR(50) DEFAULT 'healthy'")
add_column_if_missing("companies", "ats_provider", "VARCHAR(50)")
add_column_if_missing("companies", "ats_board_token", "VARCHAR(100)")
add_column_if_missing("companies", "last_synced_at", "DATETIME")
add_column_if_missing("companies", "sync_error", "TEXT")

# 2. Check data_sources table
add_column_if_missing("data_sources", "source_health", "VARCHAR(50) DEFAULT 'healthy'")

# 3. Check jobs table
add_column_if_missing("jobs", "source_id", "VARCHAR(36)")
add_column_if_missing("jobs", "education_requirements", "TEXT")
add_column_if_missing("jobs", "certifications", "TEXT")
add_column_if_missing("jobs", "work_authorization", "TEXT")
add_column_if_missing("jobs", "eligibility_label", "VARCHAR(50)")
add_column_if_missing("jobs", "source_publication_date", "DATETIME")
add_column_if_missing("jobs", "last_successful_verification", "DATETIME")
add_column_if_missing("jobs", "verification_status", "VARCHAR(50) DEFAULT 'pending'")
add_column_if_missing("jobs", "verification_error_details", "TEXT")

# 4. Check job_verifications table
add_column_if_missing("job_verifications", "response_time_ms", "INTEGER")
add_column_if_missing("job_verifications", "final_url", "VARCHAR(1000)")
add_column_if_missing("job_verifications", "error_type", "VARCHAR(100)")

# 5. Check job_audit_logs table
cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='job_audit_logs';")
if not cursor.fetchone():
    print("Creating job_audit_logs table...")
    cursor.execute("""
    CREATE TABLE job_audit_logs (
        id VARCHAR(36) PRIMARY KEY,
        job_id VARCHAR(36) NOT NULL,
        admin_user VARCHAR(100) NOT NULL,
        action VARCHAR(100) NOT NULL,
        field_name VARCHAR(100),
        old_value TEXT,
        new_value TEXT,
        notes TEXT,
        created_at DATETIME,
        FOREIGN KEY(job_id) REFERENCES jobs(id) ON DELETE CASCADE
    );
    """)
    conn.commit()

conn.close()
print("Migration completed successfully!")
