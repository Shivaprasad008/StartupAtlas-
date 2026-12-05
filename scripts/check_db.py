import sqlite3
import os

for path in ['backend/startupatlas.db', 'startupatlas.db', 'startupjobs/dev.db', 'startupjobs/prisma/dev.db']:
    if os.path.exists(path):
        conn = sqlite3.connect(path)
        cur = conn.cursor()
        tables = [t[0] for t in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
        print(f"=== DB: {path} ===")
        print("Tables:", tables)
        for tbl in ['companies', 'jobs', 'Company', 'Job']:
            if tbl in tables:
                cnt = cur.execute(f"SELECT count(*) FROM {tbl}").fetchone()[0]
                print(f"  {tbl}: {cnt} rows")
        conn.close()
    else:
        print(f"DB not found: {path}")
