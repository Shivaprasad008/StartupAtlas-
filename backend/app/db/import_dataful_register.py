import csv
import os
import sys
from typing import Any, Dict, List
import openpyxl

from app.db.session import SessionLocal
from app.services.national_register_service import ingest_register_records


def _normalize_row(raw: Dict[str, Any]) -> Dict[str, Any]:
    lower_map = {str(k).strip().lower(): v for k, v in raw.items() if k is not None}
    name = (
        lower_map.get("company / entity name")
        or lower_map.get("company name")
        or lower_map.get("entity name")
        or lower_map.get("name")
        or lower_map.get("company_name")
    )
    return {
        "company_name": name,
        "legal_name": lower_map.get("legal name") or lower_map.get("legal_name"),
        "cin": lower_map.get("cin"),
        "dpiit_number": lower_map.get("dpiit number") or lower_map.get("recognition number") or lower_map.get("dpiit_number"),
        "dpiit_recognized": True,
        "state": lower_map.get("state"),
        "district": lower_map.get("district"),
        "city": lower_map.get("city"),
        "industry": lower_map.get("industry") or lower_map.get("sector"),
        "stage_classification": lower_map.get("startup stage") or lower_map.get("stage"),
        "website_url": lower_map.get("website") or lower_map.get("company website") or lower_map.get("website_url"),
        "location_precision": "district_only",
        "operating_status": "verification_required",
        "source_name": "dataful_dpiit_register",
    }


def import_dataful_file(file_path: str, batch_size: int = 1000) -> Dict[str, Any]:
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"File not found: {file_path}")

    db = SessionLocal()
    totals = {"created": 0, "updated": 0, "linked_to_verified": 0, "skipped": 0, "total_processed": 0}
    batch: List[Dict[str, Any]] = []

    def flush():
        if not batch:
            return
        res = ingest_register_records(db, batch, source_name="dataful_dpiit_register", snapshot_date="2026-11-06")
        for k in totals:
            totals[k] += res.get(k, 0)
        batch.clear()

    try:
        ext = os.path.splitext(file_path)[1].lower()
        if ext == ".csv":
            with open(file_path, "r", encoding="utf-8-sig", newline="") as f:
                for row in csv.DictReader(f):
                    batch.append(_normalize_row(row))
                    if len(batch) >= batch_size:
                        flush()
        elif ext in {".xlsx", ".xlsm"}:
            wb = openpyxl.load_workbook(file_path, read_only=True, data_only=True)
            ws = wb.active
            if ws is None:
                raise ValueError("No active worksheet found in workbook")
            it = ws.iter_rows(values_only=True)
            headers = [str(h).strip() if h is not None else "" for h in next(it)]
            for row in it:
                raw = {headers[i]: row[i] for i in range(min(len(headers), len(row))) if headers[i]}
                batch.append(_normalize_row(raw))
                if len(batch) >= batch_size:
                    flush()
        else:
            raise ValueError(f"Unsupported file extension: {ext}. Expected .csv or .xlsx")
        flush()
        return totals
    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python -m app.db.import_dataful_register <path_to_dataful_csv_or_xlsx>")
        sys.exit(1)
    print(import_dataful_file(sys.argv[1]))
