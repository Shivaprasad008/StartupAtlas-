import io
import os
import sys
import uuid

import openpyxl
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.config import settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.main import app
from app.models.user import AdminAuditLog, User

client = TestClient(app)


def test_unauthorized_admin_user_endpoints_rejected():
    assert client.get("/api/v1/admin/users").status_code == 401
    assert client.get("/api/v1/admin/users/analytics").status_code == 401
    assert client.get("/api/v1/admin/users/export").status_code == 401


def test_registration_tracking_filters_and_secure_excel_export():
    tag = uuid.uuid4().hex[:8]
    email_new = f"regtest_{tag}@example.com"
    email_hist = f"hist_{tag}@example.com"
    admin_headers = {"X-Admin-Key": settings.ADMIN_API_KEY}

    # 1. Register new user with formula-injection test in name + referral source
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "name": "=CMD('calc')",
            "email": email_new,
            "password": "StrongPassword123!",
            "role": "recruiter",
            "registration_source": "referral",
        },
    )
    assert reg.status_code == 200, reg.text
    reg_user = reg.json()["user"]
    assert reg_user["signup_method"] == "email_password"
    assert reg_user["registration_source"] == "referral"
    assert "hashed_password" not in reg_user

    # 2. Duplicate registration returns 400
    dup = client.post(
        "/api/v1/auth/register",
        json={"name": "Dup", "email": email_new, "password": "StrongPassword123!"},
    )
    assert dup.status_code == 400

    # 3. Historical user with Unknown source/method
    db = SessionLocal()
    try:
        hist = User(
            email=email_hist,
            hashed_password=hash_password("HistPass123!"),
            name="Historical User",
            role="candidate",
        )
        db.add(hist)
        db.commit()
        db.refresh(hist)
        assert hist.signup_method == "Unknown"
        assert hist.registration_source == "Unknown"

        # 4. Analytics & filtered listing
        ana = client.get("/api/v1/admin/users/analytics", headers=admin_headers)
        assert ana.status_code == 200, ana.text
        assert ana.json()["total_users"] >= 2

        listed = client.get(
            f"/api/v1/admin/users?q={email_new}&signup_method=email_password&role=recruiter",
            headers=admin_headers,
        )
        assert listed.status_code == 200, listed.text
        items = listed.json()["items"]
        assert len(items) == 1
        assert "hashed_password" not in items[0]
        assert items[0]["email"] == email_new

        # 5. Excel export + formula-injection check + zero secrets
        exp = client.get(
            f"/api/v1/admin/users/export?q={email_new}",
            headers=admin_headers,
        )
        assert exp.status_code == 200, exp.text
        assert "spreadsheetml.sheet" in exp.headers.get("content-type", "")
        assert "StartupAtlas_User_Registrations_" in exp.headers.get("content-disposition", "")

        wb = openpyxl.load_workbook(io.BytesIO(exp.content))
        ws = wb["User Registrations"]
        assert ws.freeze_panes == "A7"
        header_row = [ws.cell(row=6, column=c).value for c in range(1, 11)]
        assert header_row == [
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
        exported_name = ws.cell(row=7, column=2).value
        assert exported_name == "'=CMD('calc')"
        raw_bytes_text = exp.content.decode("latin-1", errors="ignore")
        assert "$2b$" not in raw_bytes_text
        assert "StrongPassword123!" not in raw_bytes_text

        audit_row = (
            db.query(AdminAuditLog)
            .filter(AdminAuditLog.action == "export_users_xlsx")
            .order_by(AdminAuditLog.created_at.desc())
            .first()
        )
        assert audit_row is not None
        assert audit_row.record_count == 1

        # 6. Suspend user blocks login; reactivate restores login
        susp = client.patch(
            f"/api/v1/admin/users/{reg_user['id']}/status?account_status=suspended",
            headers=admin_headers,
        )
        assert susp.status_code == 200
        blocked_login = client.post(
            "/api/v1/auth/login",
            json={"email": email_new, "password": "StrongPassword123!"},
        )
        assert blocked_login.status_code == 403

        react = client.patch(
            f"/api/v1/admin/users/{reg_user['id']}/status?account_status=active&email_verified=true",
            headers=admin_headers,
        )
        assert react.status_code == 200
        assert react.json()["email_verified"] is True

        ok_login = client.post(
            "/api/v1/auth/login",
            json={"email": email_new, "password": "StrongPassword123!"},
        )
        assert ok_login.status_code == 200

        # Cleanup test users
        for u in db.query(User).filter(User.email.in_([email_new, email_hist])).all():
            db.delete(u)
        db.commit()
    finally:
        db.close()
