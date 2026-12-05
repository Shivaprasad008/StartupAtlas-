"""
scripts/normalize_locations.py — Normalize and clean all job locations across backend and prisma DBs.
"""

import sqlite3
import os
import re

dbs = [
    os.path.abspath("backend/startupatlas.db"),
    os.path.abspath("startupjobs/prisma/dev.db")
]

FOREIGN_KEYWORDS = [
    "santa clara", "san mateo", "new york", "chicago", "raleigh", "austin",
    "boston", "los angeles", "letterkenny", "donegal", "manila", "philippines",
    "indonesia", "jakarta", "vietnam", "johannesburg", "south africa", "london",
    "dubai", "germany", "egypt", "worldwide", "georgia", "florida", ", us"
]

def normalize_db(db_path):
    print(f"\n--- Normalizing: {db_path} ---")
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()

    # Determine table name
    cur.execute("SELECT name FROM sqlite_master WHERE type='table'")
    tables = [r[0] for r in cur.fetchall()]
    job_table = "jobs" if "jobs" in tables else ("Job" if "Job" in tables else None)
    if not job_table:
        print("No job table found")
        conn.close()
        return

    # 1. Foreign locations -> country='International', state=None
    for fk in FOREIGN_KEYWORDS:
        if job_table == "jobs":
            cur.execute(f"UPDATE jobs SET country='International', state=NULL WHERE lower(location_text) LIKE '%{fk}%' OR lower(city) LIKE '%{fk}%'")
        else:
            cur.execute(f"UPDATE Job SET country='International', state=NULL WHERE lower(locationText) LIKE '%{fk}%' OR lower(city) LIKE '%{fk}%'")
    
    # 2. Pan-India / Remote -> city=NULL, state='All India', country='India'
    pan_india_conditions = ["lower(location_text) = 'india'", "lower(location_text) = 'remote'", "lower(location_text) = 'remote, india'"] if job_table == "jobs" else ["lower(locationText) = 'india'", "lower(locationText) = 'remote'", "lower(locationText) = 'remote, india'"]
    for cond in pan_india_conditions:
        cur.execute(f"UPDATE {job_table} SET city=NULL, state='All India', country='India' WHERE {cond}")

    # 3. Known Indian Cities mapping
    indian_city_state = [
        ("bengaluru", "Bengaluru", "Karnataka"),
        ("bangalore", "Bengaluru", "Karnataka"),
        ("chikkaballapur", "Chikkaballapur", "Karnataka"),
        ("mysuru", "Mysuru", "Karnataka"),
        ("mangalore", "Mangaluru", "Karnataka"),
        ("mumbai", "Mumbai", "Maharashtra"),
        ("pune", "Pune", "Maharashtra"),
        ("nagpur", "Nagpur", "Maharashtra"),
        ("chennai", "Chennai", "Tamil Nadu"),
        ("madras", "Chennai", "Tamil Nadu"),
        ("palacode", "Palacode", "Tamil Nadu"),
        ("hosur", "Hosur", "Tamil Nadu"),
        ("coimbatore", "Coimbatore", "Tamil Nadu"),
        ("hyderabad", "Hyderabad", "Telangana"),
        ("lucknow", "Lucknow", "Uttar Pradesh"),
        ("noida", "Noida", "Uttar Pradesh"),
        ("greater noida", "Noida", "Uttar Pradesh"),
        ("kanpur", "Kanpur", "Uttar Pradesh"),
        ("delhi", "Delhi NCR", "Delhi"),
        ("new delhi", "Delhi NCR", "Delhi"),
        ("gurugram", "Gurugram", "Haryana"),
        ("gurgaon", "Gurugram", "Haryana"),
        ("faridabad", "Faridabad", "Haryana"),
        ("kochi", "Kochi", "Kerala"),
        ("cochin", "Kochi", "Kerala"),
        ("thiruvananthapuram", "Thiruvananthapuram", "Kerala"),
        ("surat", "Surat", "Gujarat"),
        ("ahmedabad", "Ahmedabad", "Gujarat"),
        ("jaipur", "Jaipur", "Rajasthan"),
        ("kolkata", "Kolkata", "West Bengal"),
        ("bhubaneswar", "Bhubaneswar", "Odisha"),
        ("shopian", "Shopian", "Jammu and Kashmir"),
        ("srinagar", "Srinagar", "Jammu and Kashmir"),
        ("jammu", "Jammu", "Jammu and Kashmir"),
        ("chandigarh", "Chandigarh", "Chandigarh"),
        ("mohali", "Mohali", "Punjab"),
        ("indore", "Indore", "Madhya Pradesh"),
        ("bhopal", "Bhopal", "Madhya Pradesh"),
        ("patna", "Patna", "Bihar"),
        ("ranchi", "Ranchi", "Jharkhand"),
        ("guwahati", "Guwahati", "Assam"),
        ("dehradun", "Dehradun", "Uttarakhand"),
        ("panaji", "Panaji", "Goa")
    ]

    for key, c_title, s_title in indian_city_state:
        loc_col = "location_text" if job_table == "jobs" else "locationText"
        cur.execute(f"""
            UPDATE {job_table}
            SET city=?, state=?, country='India'
            WHERE (lower({loc_col}) LIKE '%{key}%' OR lower(city) = '{key}')
              AND country != 'International'
        """, (c_title, s_title))

    conn.commit()

    # Report results
    cur.execute(f"SELECT state, count(*) FROM {job_table} WHERE country='India' GROUP BY state ORDER BY count(*) DESC")
    print("Indian States breakdown:")
    for row in cur.fetchall():
        print(f"  {row[0]}: {row[1]}")

    cur.execute(f"SELECT city, count(*) FROM {job_table} WHERE country='India' AND city IS NOT NULL GROUP BY city ORDER BY count(*) DESC LIMIT 10")
    print("Top Indian Cities:")
    for row in cur.fetchall():
        print(f"  {row[0]}: {row[1]}")

    cur.execute(f"SELECT count(*) FROM {job_table} WHERE country='International'")
    print(f"International jobs isolated: {cur.fetchone()[0]}")

    conn.close()

if __name__ == "__main__":
    for db in dbs:
        if os.path.exists(db):
            normalize_db(db)
