import io
import os
import sys
import pytest
from docx import Document as DocxDocument
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.encryption import decrypt_secret, encrypt_secret
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.main import app
from app.models.company import Company
from app.models.contact import RecruitmentContact
from app.models.gmail import GmailConnection
from app.models.job import Job
from app.models.user import User
from app.services.application_service import (
    ApplicationTrackingService,
    HRContactVerificationService,
)
from app.services.gmail_service import GmailOAuthService
from app.services.matching_service import JobMatchingEngine
from app.services.resume_service import ResumeParsingService


Base.metadata.create_all(bind=engine)
client = TestClient(app)


def _create_docx_bytes(text_lines: list[str]) -> bytes:
    doc = DocxDocument()
    for ln in text_lines:
        doc.add_paragraph(ln)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_docx_parsing_and_no_invented_skills():
    raw_bytes = _create_docx_bytes([
        "Aarav Sharma",
        "aarav.sharma@example.com | +91 9876543210 | Bengaluru",
        "EDUCATION",
        "B.Tech Computer Science, NIT Surathkal, 2025",
        "SKILLS",
        "Python, FastAPI, PostgreSQL, Git",
        "PROJECTS",
        "Startup Jobs Tracker built with Python and FastAPI",
    ])
    text = ResumeParsingService.extract_text_from_bytes(raw_bytes, ".docx")
    parsed = ResumeParsingService.parse_resume_text(text)

    assert parsed.full_name == "Aarav Sharma"
    assert parsed.email == "aarav.sharma@example.com"
    assert "Python" in parsed.skills.languages
    assert "FastAPI" in parsed.skills.frameworks
    # Must NOT invent skills not present in resume
    assert "Kubernetes" not in parsed.skills.tools
    assert "Ruby" not in parsed.skills.languages


def test_token_encryption_and_oauth_state():
    secret = "ya29.test_refresh_token_secret"
    enc = encrypt_secret(secret)
    assert enc != secret
    assert decrypt_secret(enc) == secret


def test_hr_contact_never_guesses_and_falls_back_to_ats():
    db = SessionLocal()
    try:
        comp = Company(slug="ats-only-test-co", name="ATS Only Co", city="Bengaluru", state="Karnataka")
        db.add(comp)
        db.flush()
        job = Job(
            company_id=comp.id,
            title="Backend Python Intern",
            application_url="https://boards.greenhouse.io/atsonco/jobs/123",
            status="open",
            lifecycle_status="live",
        )
        db.add(job)
        db.flush()
        res = HRContactVerificationService.resolve_for_job(db, job)
        assert res.available is False
        assert res.hr_email is None
        assert res.application_method == "official_ats_application"
        assert "not available" in res.message.lower()
    finally:
        db.rollback()
        db.close()


@pytest.mark.asyncio
async def test_full_resume_matching_and_two_stage_approval_workflow():
    db = SessionLocal()
    sent_calls = []

    async def mock_gmail_send(db, conn, to_email, subject, body_text, attachment_path=None, attachment_filename=None):
        sent_calls.append({"to": to_email, "subject": subject, "body": body_text})
        return f"mock-msg-{len(sent_calls)}"

    try:
        # 1. Create test user, company, verified HR contact, and live job
        user = User(email="candidate_test@example.com", hashed_password="x", name="Test Candidate")
        other_user = User(email="other_user@example.com", hashed_password="x", name="Other User")
        db.add_all([user, other_user])
        db.flush()

        comp = Company(slug="mock-startup-ai", name="Mock Startup AI", city="Hyderabad", state="Telangana")
        db.add(comp)
        db.flush()

        db.add(
            RecruitmentContact(
                company_id=comp.id,
                contact_type="hr_email",
                value="careers@gmail.com",  # valid MX domain for syntax + DNS test
                verification_status="verified",
            )
        )
        job = Job(
            company_id=comp.id,
            title="Python Developer",
            city="Hyderabad",
            state="Telangana",
            work_mode="onsite",
            fresher_eligible=True,
            experience_min=0,
            required_skills='["Python", "FastAPI", "SQL"]',
            application_url="https://example.com/jobs/python-dev",
            status="open",
            lifecycle_status="live",
        )
        db.add(job)
        db.flush()

        # Connect mock Gmail
        db.add(
            GmailConnection(
                user_id=user.id,
                gmail_address="candidate_test@gmail.com",
                encrypted_access_token=encrypt_secret("mock-access"),
                encrypted_refresh_token=encrypt_secret("mock-refresh"),
                status="connected",
            )
        )
        db.commit()

        # 2. Check matching engine mandatory eligibility gate on senior job
        from app.models.resume import CandidateProfile
        profile = CandidateProfile(
            user_id=user.id,
            full_name="Test Candidate",
            email="candidate_test@example.com",
            skills_json='{"languages": ["Python", "SQL"], "frameworks": ["FastAPI"], "tools": [], "technical_skills": []}',
            experience_years=0.0,
            experience_level="fresher",
            is_confirmed=True,
        )
        db.add(profile)
        db.commit()

        eval_ok = JobMatchingEngine.evaluate_job(profile, job)
        assert eval_ok["mandatory_eligible"] is True
        assert "Python" in eval_ok["skills_matched"]

        senior_job = Job(
            company_id=comp.id,
            title="Principal Python Architect",
            experience_min=6,
            fresher_eligible=False,
            required_skills='["Python", "FastAPI", "SQL"]',
            status="open",
            lifecycle_status="live",
        )
        eval_senior = JobMatchingEngine.evaluate_job(profile, senior_job)
        assert eval_senior["mandatory_eligible"] is False
        assert len(eval_senior["mandatory_gaps"]) == 1

        # 3. Prepare application & send confirmation email
        from app.schemas.applications import ApplicationPrepareRequest, ApplicationDraftUpdate
        app_obj = ApplicationTrackingService.prepare_application(
            db, user, ApplicationPrepareRequest(job_id=job.id)
        )
        assert app_obj.sending_status == "draft"
        assert app_obj.recipient_email == "careers@gmail.com"

        conf = await ApplicationTrackingService.request_confirmation(
            db, user, app_obj.id, email_sender=mock_gmail_send
        )
        assert conf.sending_status == "awaiting_confirmation"
        assert len(sent_calls) == 1
        assert "Confirm your application" in sent_calls[0]["subject"]

        # 4. Modifying draft invalidates prior approval
        ApplicationTrackingService.update_draft(
            db, user, app_obj.id, ApplicationDraftUpdate(email_subject="Updated Subject")
        )
        with pytest.raises(Exception):
            await ApplicationTrackingService.process_approval_decision(
                db, user, app_obj.id, "approve", email_sender=mock_gmail_send
            )

        # 5. Re-request confirmation and approve -> sends via Gmail & blocks duplicate
        await ApplicationTrackingService.request_confirmation(
            db, user, app_obj.id, email_sender=mock_gmail_send
        )
        sent_app = await ApplicationTrackingService.process_approval_decision(
            db, user, app_obj.id, "approve", email_sender=mock_gmail_send
        )
        assert sent_app.sending_status == "sent"
        assert sent_app.gmail_message_id is not None
        assert len(sent_calls) == 3  # 2 confirmations + 1 HR send

        # Duplicate send blocked
        with pytest.raises(Exception):
            await ApplicationTrackingService.process_approval_decision(
                db, user, app_obj.id, "approve", email_sender=mock_gmail_send
            )

        # 6. AI Career Agent conversation persistence & cross-user isolation
        from app.services.ai_search_service import AIChatService
        chat_res = AIChatService.chat(db, user, "Find fresher Python Developer jobs in Hyderabad")
        assert chat_res.conversation_id != "guest"
        assert len(chat_res.jobs) >= 1
        convs = AIChatService.list_conversations(db, user)
        assert len(convs) >= 1
        with pytest.raises(Exception):
            AIChatService.get_conversation(db, other_user, chat_res.conversation_id)
    finally:
        db.rollback()
        # Clean up test records
        for u_email in ("candidate_test@example.com", "other_user@example.com"):
            u = db.query(User).filter(User.email == u_email).first()
            if u:
                db.delete(u)
        for slug in ("mock-startup-ai", "ats-only-test-co"):
            c = db.query(Company).filter(Company.slug == slug).first()
            if c:
                db.delete(c)
        db.commit()
        db.close()
