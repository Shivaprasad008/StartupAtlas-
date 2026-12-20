import io
import json
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.user import AdminAuditLog, User

FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def sanitize_excel_cell(value: Any) -> Any:
    """Prevent Excel formula injection (CSV/XLSX injection) on text values."""
    if value is None:
        return ""
    if isinstance(value, (int, float, bool)):
        return value
    text = str(value)
    if text and text[0] in FORMULA_PREFIXES:
        return f"'{text}"
    return text


def _parse_iso_date(date_str: Optional[str], end_of_day: bool = False) -> Optional[datetime]:
    if not date_str:
        return None
    raw = date_str.strip()
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if dt.tzinfo is not None:
            dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
        if len(raw) == 10 and end_of_day:
            dt = dt.replace(hour=23, minute=59, second=59, microsecond=999999)
        return dt
    except Exception:
        return None


def _serialize_user_admin(u: User) -> Dict[str, Any]:
    return {
        "id": u.id,
        "name": u.name,
        "email": u.email,
        "role": u.role or "candidate",
        "signup_method": u.signup_method or "Unknown",
        "registration_source": u.registration_source or "Unknown",
        "campaign_attribution": u.campaign_attribution,
        "email_verified": bool(u.email_verified),
        "account_status": u.account_status or "active",
        "last_login_at": u.last_login_at.isoformat() if u.last_login_at else None,
        "created_at": u.created_at.isoformat() if u.created_at else None,
        "updated_at": u.updated_at.isoformat() if u.updated_at else None,
    }


class AdminUserService:
    """Admin user registration analytics, filtering, and secure Excel export."""

    @staticmethod
    def build_filtered_query(
        db: Session,
        q: Optional[str] = None,
        signup_method: Optional[str] = None,
        registration_source: Optional[str] = None,
        email_verified: Optional[bool] = None,
        account_status: Optional[str] = None,
        role: Optional[str] = None,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
    ):
        query = db.query(User)

        if q:
            term = f"%{q.strip().lower()}%"
            query = query.filter(
                or_(
                    func.lower(User.name).like(term),
                    func.lower(User.email).like(term),
                )
            )

        if signup_method:
            query = query.filter(func.lower(User.signup_method) == signup_method.strip().lower())

        if registration_source:
            query = query.filter(func.lower(User.registration_source) == registration_source.strip().lower())

        if email_verified is not None:
            query = query.filter(User.email_verified.is_(email_verified))

        if account_status:
            query = query.filter(func.lower(User.account_status) == account_status.strip().lower())

        if role:
            query = query.filter(func.lower(User.role) == role.strip().lower())

        dt_from = _parse_iso_date(date_from, end_of_day=False)
        if dt_from:
            query = query.filter(User.created_at >= dt_from)

        dt_to = _parse_iso_date(date_to, end_of_day=True)
        if dt_to:
            query = query.filter(User.created_at <= dt_to)

        return query

    @staticmethod
    def get_analytics(db: Session) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        week_start = today_start - timedelta(days=today_start.weekday())
        month_start = today_start.replace(day=1)

        total_users = db.query(func.count(User.id)).scalar() or 0
        new_today = db.query(func.count(User.id)).filter(User.created_at >= today_start).scalar() or 0
        new_this_week = db.query(func.count(User.id)).filter(User.created_at >= week_start).scalar() or 0
        new_this_month = db.query(func.count(User.id)).filter(User.created_at >= month_start).scalar() or 0

        email_verified_count = db.query(func.count(User.id)).filter(User.email_verified.is_(True)).scalar() or 0
        email_unverified_count = db.query(func.count(User.id)).filter(User.email_verified.is_(False)).scalar() or 0

        active_accounts = (
            db.query(func.count(User.id))
            .filter(or_(User.account_status.is_(None), func.lower(User.account_status) == "active"))
            .scalar()
            or 0
        )
        suspended_accounts = (
            db.query(func.count(User.id))
            .filter(func.lower(User.account_status) == "suspended")
            .scalar()
            or 0
        )

        method_rows = db.query(User.signup_method, func.count(User.id)).group_by(User.signup_method).all()
        method_breakdown = {(m or "Unknown"): c for m, c in method_rows}

        source_rows = db.query(User.registration_source, func.count(User.id)).group_by(User.registration_source).all()
        source_breakdown = {(s or "Unknown"): c for s, c in source_rows}

        # Trends computed from actual created_at timestamps
        recent_users = db.query(User.created_at).order_by(User.created_at.asc()).all()
        daily_map: Dict[str, int] = {}
        weekly_map: Dict[str, int] = {}
        monthly_map: Dict[str, int] = {}
        for (created_at,) in recent_users:
            if not created_at:
                continue
            day_key = created_at.strftime("%Y-%m-%d")
            week_key = (created_at - timedelta(days=created_at.weekday())).strftime("%Y-%m-%d")
            month_key = created_at.strftime("%Y-%m")
            daily_map[day_key] = daily_map.get(day_key, 0) + 1
            weekly_map[week_key] = weekly_map.get(week_key, 0) + 1
            monthly_map[month_key] = monthly_map.get(month_key, 0) + 1

        return {
            "total_users": total_users,
            "new_today": new_today,
            "new_this_week": new_this_week,
            "new_this_month": new_this_month,
            "email_verified_count": email_verified_count,
            "email_unverified_count": email_unverified_count,
            "active_accounts": active_accounts,
            "suspended_accounts": suspended_accounts,
            "signup_method_breakdown": {
                "email_password": method_breakdown.get("email_password", 0),
                "google": method_breakdown.get("google", 0),
                "linkedin": method_breakdown.get("linkedin", 0),
                "unknown": method_breakdown.get("Unknown", 0),
                "other": sum(
                    v for k, v in method_breakdown.items() if k not in {"email_password", "google", "linkedin", "Unknown"}
                ),
            },
            "registration_source_breakdown": source_breakdown,
            "trends": {
                "daily": [{"period": k, "count": v} for k, v in sorted(daily_map.items())[-14:]],
                "weekly": [{"period": k, "count": v} for k, v in sorted(weekly_map.items())[-8:]],
                "monthly": [{"period": k, "count": v} for k, v in sorted(monthly_map.items())[-6:]],
            },
        }

    @staticmethod
    def list_users(
        db: Session,
        q: Optional[str] = None,
        signup_method: Optional[str] = None,
        registration_source: Optional[str] = None,
        email_verified: Optional[bool] = None,
        account_status: Optional[str] = None,
        role: Optional[str] = None,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
        page: int = 1,
        limit: int = 25,
    ) -> Dict[str, Any]:
        query = AdminUserService.build_filtered_query(
            db=db,
            q=q,
            signup_method=signup_method,
            registration_source=registration_source,
            email_verified=email_verified,
            account_status=account_status,
            role=role,
            date_from=date_from,
            date_to=date_to,
        )
        total = query.count()
        offset = (page - 1) * limit
        rows = query.order_by(User.created_at.desc()).offset(offset).limit(limit).all()
        total_pages = (total + limit - 1) // limit if total > 0 else 1
        return {
            "items": [_serialize_user_admin(u) for u in rows],
            "pagination": {
                "page": page,
                "limit": limit,
                "total": total,
                "totalPages": total_pages,
            },
        }

    @staticmethod
    def export_users_xlsx(
        db: Session,
        q: Optional[str] = None,
        signup_method: Optional[str] = None,
        registration_source: Optional[str] = None,
        email_verified: Optional[bool] = None,
        account_status: Optional[str] = None,
        role: Optional[str] = None,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
        admin_actor: str = "admin_api_key",
    ) -> Tuple[bytes, str]:
        query = AdminUserService.build_filtered_query(
            db=db,
            q=q,
            signup_method=signup_method,
            registration_source=registration_source,
            email_verified=email_verified,
            account_status=account_status,
            role=role,
            date_from=date_from,
            date_to=date_to,
        )
        users: List[User] = query.order_by(User.created_at.desc()).all()

        now = datetime.now(timezone.utc).replace(tzinfo=None)
        filters_applied = {
            k: v
            for k, v in {
                "q": q,
                "signup_method": signup_method,
                "registration_source": registration_source,
                "email_verified": email_verified,
                "account_status": account_status,
                "role": role,
                "date_from": date_from,
                "date_to": date_to,
            }.items()
            if v is not None and v != ""
        }

        wb = openpyxl.Workbook()
        ws = wb.active
        if ws is None:
            ws = wb.create_sheet("User Registrations")
        ws.title = "User Registrations"

        # Report Metadata Rows
        ws["A1"] = "StartupAtlas India — User Registration Report"
        ws["A1"].font = Font(bold=True, size=14, color="0F172A")
        ws["A2"] = f"Exported At (UTC): {now.strftime('%Y-%m-%d %H:%M:%S UTC')}"
        ws["A3"] = f"Applied Filters: {json.dumps(filters_applied) if filters_applied else 'All Registrations'}"
        ws["A4"] = f"Total Exported Records: {len(users)}"

        headers = [
            "User ID",
            "Full Name",
            "Email ID",
            "Registration Date",
            "Signup Method",
            "Registration Source",
            "Email Verified",
            "Account Status",
            "Account Role",
            "Last Login",
        ]
        header_row = 6
        header_fill = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid")
        header_font = Font(bold=True, color="FFFFFF", size=11)

        for col_idx, col_name in enumerate(headers, start=1):
            cell = ws.cell(row=header_row, column=col_idx, value=col_name)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="left", vertical="center")

        for idx, u in enumerate(users, start=header_row + 1):
            row_values = [
                sanitize_excel_cell(u.id),
                sanitize_excel_cell(u.name),
                sanitize_excel_cell(u.email),
                u.created_at.strftime("%Y-%m-%d %H:%M:%S") if u.created_at else "",
                sanitize_excel_cell(u.signup_method or "Unknown"),
                sanitize_excel_cell(u.registration_source or "Unknown"),
                "Yes" if u.email_verified else "No",
                sanitize_excel_cell((u.account_status or "active").capitalize()),
                sanitize_excel_cell((u.role or "candidate").capitalize()),
                u.last_login_at.strftime("%Y-%m-%d %H:%M:%S") if u.last_login_at else "Never",
            ]
            for col_idx, val in enumerate(row_values, start=1):
                ws.cell(row=idx, column=col_idx, value=val)

        # Freeze header row and apply auto-filter
        ws.freeze_panes = f"A{header_row + 1}"
        last_row = max(header_row, header_row + len(users))
        ws.auto_filter.ref = f"A{header_row}:{get_column_letter(len(headers))}{last_row}"

        col_widths = [38, 24, 30, 22, 18, 20, 15, 16, 15, 22]
        for col_idx, width in enumerate(col_widths, start=1):
            ws.column_dimensions[get_column_letter(col_idx)].width = width

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)

        # Audit log entry (never stores passwords or secrets)
        db.add(
            AdminAuditLog(
                admin_actor=admin_actor,
                action="export_users_xlsx",
                filters_json=json.dumps(filters_applied),
                record_count=len(users),
                result="success",
            )
        )
        db.commit()

        filename = f"StartupAtlas_User_Registrations_{now.strftime('%Y-%m-%d')}.xlsx"
        return buf.getvalue(), filename
