import os
import sys

# Ensure backend package is in path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend")))

from app.db.base import Base
from app.db.session import engine, SessionLocal
from app.ingestion.csv_importer import CsvImporter

def main():
    Base.metadata.create_all(bind=engine)
    
    csv_path = os.path.join(os.path.dirname(__file__), "..", "data", "templates", "companies.csv")
    if len(sys.argv) > 1:
        csv_path = sys.argv[1]

    if not os.path.exists(csv_path):
        print(f"Error: File not found: {csv_path}")
        sys.exit(1)

    print(f"Importing companies from: {csv_path}")
    with open(csv_path, "r", encoding="utf-8") as f:
        content = f.read()

    db = SessionLocal()
    try:
        importer = CsvImporter(db)
        res = importer.import_companies(content, dry_run=False)
        print("Import Results:", res)
    finally:
        db.close()

if __name__ == "__main__":
    main()
