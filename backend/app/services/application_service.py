import json
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, List, Optional, cast
from urllib.parse import urlparse

import dns.resolver
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.encryption import sha256_hex
from app.core.logging import logger
from app.models.application import (
    ApplicationAudit,
    ApplicationNotification,
    ApplicationStatusEvent,
    EmailApproval,
    JobApplication,
)
from app.models.contact import RecruitmentContact
from app.models.gmail import GmailConnection
from app.models.job import Job
from app.models.resume import CandidateProfile, Resume
from app.models.user import User
from app.schemas.applications import (
    ApplicationDraftUpdate,
    ApplicationPrepareRequest,
    ApplicationResponse,
    ApplicationsDashboardResponse,
    HRContactResolution,
    SendConfirmationResponse,
)
from app.services.gmail_service import GmailSendingService
from app.services.matching_service import JobMatchingEngine
from app.services.notification_service import ApplicationNotificationService

VALID_APPLICATION_STATUSES = {
    "saved",
    "ready_to_apply",
    "application_submitted",
    "employer_viewed",
    "under_review",
    "shortlisted",
    "interview_scheduled",
    "interview_completed",
    "offer_received",
    "selected",
    "rejected",
    "withdrawn",
}

EMPLOYER_ONLY_STATUSES = {
    "employer_viewed",
    "under_review",
    "shortlisted",
    "interview_scheduled",
    "interview_completed",
    "offer_received",
    "selected",
    "rejected",
}

ACTIVE_STAGES = {
    "saved",
    "ready_to_apply",
    "application_submitted",
    "employer_viewed",
    "under_review",
    "shortlisted",
    "interview_scheduled",
    "interview_completed",
}

ALLOWED_TRANSITIONS = {
    "saved": {"ready_to_apply", "application_submitted", "withdrawn"},
    "ready_to_apply": {"saved", "application_submitted", "withdrawn"},
    "application_submitted": {
        "ready_to_apply",  # candidate corrects accidental confirmation
        "employer_viewed",
        "under_review",
        "shortlisted",
        "interview_scheduled",
        "offer_received",
        "selected",
        "rejected",
        "withdrawn",
    },
    "employer_viewed": {
        "under_review",
        "shortlisted",
        "interview_scheduled",
        "offer_received",
        "selected",
        "rejected",
        "withdrawn",
    },
    "under_review": {
        "shortlisted",
        "interview_scheduled",
        "offer_received",
        "selected",
        "rejected",
        "withdrawn",
    },
    "shortlisted": {
        "interview_scheduled",
        "interview_completed",
        "offer_received",
        "selected",
        "rejected",
        "withdrawn",
    },
    "interview_scheduled": {
        "interview_completed",
        "offer_received",
        "selected",
        "rejected",
        "withdrawn",
    },
    "interview_completed": {
        "offer_received",
        "selected",
        "rejected",
        "withdrawn",
    },
    "offer_received": {"selected", "rejected", "withdrawn"},
    "selected": set(),
    "rejected": set(),
    "withdrawn": set(),
}

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


def _validate_email_syntax_and_domain(email: str) -> tuple[bool, str]:
    email = (email or "").strip()
    if not EMAIL_REGEX.match(email):
        return False, "Invalid email syntax."
    domain = email.split("@", 1)[1].lower()
    try:
        answers = dns.resolver.resolve(domain, "MX", lifetime=3.0)
        if len(answers) > 0:
            return True, "syntax_and_mx_valid"
    except Exception:
        try:
            dns.resolver.resolve(domain, "A", lifetime=3.0)
            return True, "syntax_and_domain_a_valid"
        except Exception:
            return False, f"Domain '{domain}' has no reachable MX/A DNS records."
    return False, "DNS lookup failed."


class HRContactVerificationService:  # noqa: F811
    @staticmethod
    def resolve_for_job(db: Session, job: Job, custom_hr_email: Optional[str] = None) -> HRContactResolution:
        company = job.company
        company_domain = None
        if company and company.website_url:
            company_domain = urlparse(company.website_url).netloc.replace("www.", "")

        # 1. Search RecruitmentContact records in priority order
        if company:
            contacts = (
                db.query(RecruitmentContact)
                .filter(RecruitmentContact.company_id == company.id)
                .all()
            )
            for c_raw in contacts:
                c = cast(Any, c_raw)
                if c.value and EMAIL_REGEX.match(str(c.value).strip()):
                    ok, method = _validate_email_syntax_and_domain(str(c.value).strip())
                    if ok:
                        return HRContactResolution(
                            available=True,
                            hr_email=str(c.value).strip(),
                            company_domain=company_domain,
                            source_page=cast(Optional[str], c.source_url or company.careers_url or company.contact_page_url),
                            verification_method=f"published_contact_{method}",
                            verification_status="verified" if str(c.verification_status) == "verified" else "unverified",
                            application_method="email_application",
                            message="Employer-published recruiting email found.",
                        )

        # 2. Search individual job posting description for explicit recruiting email
        job_any = cast(Any, job)
        job_text = f"{job_any.description or ''} {job_any.required_qualifications or ''}"
        found_emails = re.findall(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", job_text)
        for em in found_emails:
            ok, method = _validate_email_syntax_and_domain(em)
            if ok:
                return HRContactResolution(
                    available=True,
                    hr_email=em,
                    company_domain=company_domain,
                    source_page=cast(Optional[str], job_any.source_url or job_any.application_url),
                    verification_method=f"job_posting_{method}",
                    verification_status="unverified",
                    application_method="email_application",
                    message="Recruiting email extracted from official job posting.",
                )

        # 3. Candidate-provided and confirmed contact (explicitly supplied, never guessed)
        if custom_hr_email:
            ok, method = _validate_email_syntax_and_domain(custom_hr_email)
            if ok:
                return HRContactResolution(
                    available=True,
                    hr_email=custom_hr_email.strip(),
                    company_domain=company_domain,
                    source_page="candidate_provided",
                    verification_method=f"candidate_confirmed_{method}",
                    verification_status="unverified",
                    application_method="email_application",
                    message="Candidate-provided HR email validated for syntax & domain.",
                )

        # 4. Never guess hr@company.com — fall back to Official ATS Application
        return HRContactResolution(
            available=False,
            hr_email=None,
            company_domain=company_domain,
            source_page=cast(Optional[str], job_any.application_url or (company.careers_url if company else None)),
            verification_method="none",
            verification_status="unavailable",
            application_method="official_ats_application",
            message="HR email not available. Apply through the official job application link.",
        )


class ApplicationEmailGenerator:
    @staticmethod
    def generate_draft(
        profile: CandidateProfile,
        job: Job,
        matched_skills: List[str],
        has_resume_attachment: bool,
    ) -> tuple[str, str]:
        if not profile.is_confirmed:
            raise HTTPException(
                status_code=400,
                detail="Please review and confirm your candidate profile before generating an application email.",
            )

        company_name = job.company.name if job.company else "the hiring team"
        candidate_name = profile.full_name or "Candidate"

        if settings.GEMINI_API_KEY:
            ai_res = ApplicationEmailGenerator._try_ai_email(
                profile, job, company_name, candidate_name, matched_skills, has_resume_attachment
            )
            if ai_res:
                return ai_res

        skills_obj = {}
        if profile.skills_json:
            try:
                skills_obj = json.loads(profile.skills_json)
            except Exception:
                pass
        all_skills = (
            skills_obj.get("languages", [])
            + skills_obj.get("frameworks", [])
            + skills_obj.get("tools", [])
        )
        highlight_skills = matched_skills[:5] if matched_skills else all_skills[:5]

        projects = []
        if profile.projects_json:
            try:
                projects = json.loads(profile.projects_json)
            except Exception:
                pass

        proj_line = ""
        if projects:
            p0 = projects[0]
            proj_line = f"\nIn particular, my project \"{p0.get('name', 'Technical Project')}\" demonstrates hands-on experience relevant to this position."

        skills_line = (
            f"My technical toolkit includes {', '.join(highlight_skills)}."
            if highlight_skills
            else ""
        )
        attach_line = (
            "\nI have attached my updated resume for your review."
            if has_resume_attachment
            else ""
        )

        subject = f"Application for {job.title} — {candidate_name}"
        body = (
            f"Dear {company_name} Hiring Team,\n\n"
            f"I am writing to express my interest in the {job.title} position at {company_name}.\n\n"
            f"{skills_line}{proj_line}\n"
            f"I would welcome the opportunity to contribute to {company_name} and discuss how my background aligns with your team's goals.{attach_line}\n\n"
            f"Best regards,\n{candidate_name}\n"
            f"{profile.email or ''}"
            f"{(' | ' + profile.phone) if profile.phone else ''}"
        ).strip()
        return subject, body

    @staticmethod
    def _try_ai_email(
        profile: CandidateProfile,
        job: Job,
        company_name: str,
        candidate_name: str,
        matched_skills: List[str],
        has_resume_attachment: bool,
    ) -> Optional[tuple[str, str]]:
        try:
            from google import genai
            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            prompt = (
                "Write a concise, personalized job application email.\n"
                "STRICT RULE: Use ONLY facts from the confirmed candidate profile and job description below. "
                "NEVER invent achievements, companies, skills, or project metrics.\n"
                'Return JSON: {"subject": str, "body": str}\n\n'
                f"Candidate: {candidate_name}, Email: {profile.email}, Exp: {profile.experience_years} yrs\n"
                f"Matched Skills: {', '.join(matched_skills)}\n"
                f"Projects: {profile.projects_json or '[]'}\n"
                f"Company: {company_name}\n"
                f"Job Title: {job.title}\n"
                f"Resume Attached: {has_resume_attachment}\n"
            )
            resp = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=prompt,
                config={"response_mime_type": "application/json", "temperature": 0.2},
            )
            data = json.loads(resp.text or "{}")
            if data.get("subject") and data.get("body"):
                return data["subject"], data["body"]
        except Exception as exc:
            logger.warning(f"AI email generation fallback: {exc}")
        return None


def _compute_content_hash(recipient: str, subject: str, body: str) -> str:
    return sha256_hex(f"{recipient.strip()}|{subject.strip()}|{body.strip()}")


def _log_audit(db: Session, app_id: str, user_id: str, event_type: str, result: str, details: str = "", error_info: Optional[str] = None):
    db.add(
        ApplicationAudit(
            application_id=app_id,
            user_id=user_id,
            event_type=event_type,
            result=result,
            details=details,
            error_info=error_info,
        )
    )


class ApplicationTrackingService:
    @staticmethod
    def prepare_application(db: Session, user: User, req: ApplicationPrepareRequest) -> JobApplication:
        uid = user.id
        job_raw = db.query(Job).filter(Job.id == req.job_id, Job.deleted_at.is_(None)).first()
        if not job_raw:
            raise HTTPException(status_code=404, detail="Job not found.")
        job = cast(Any, job_raw)
        if str(job.status) != "open" or str(job.lifecycle_status) == "expired":
            raise HTTPException(status_code=400, detail="This job listing is expired or closed.")

        profile = db.query(CandidateProfile).filter(CandidateProfile.user_id == uid).first()
        if not profile or not profile.is_confirmed:
            raise HTTPException(
                status_code=400,
                detail="Please upload your resume and confirm your candidate profile before preparing an application.",
            )

        resume_id = req.resume_id or profile.active_resume_id
        resume = None
        if resume_id:
            resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == uid).first()

        hr_info = HRContactVerificationService.resolve_for_job(db, job_raw, req.custom_hr_email)
        eval_res = JobMatchingEngine.evaluate_job(profile, job_raw)

        subject = None
        body = None
        if hr_info.application_method == "email_application":
            subject, body = ApplicationEmailGenerator.generate_draft(
                profile=profile,
                job=job_raw,
                matched_skills=eval_res["skills_matched"],
                has_resume_attachment=resume is not None,
            )

        app = JobApplication(
            user_id=uid,
            job_id=str(job.id),
            resume_id=resume.id if resume else None,
            company_name=str(job.company.name) if job.company else "Startup",
            job_title=str(job.title),
            location_text=cast(Optional[str], job.location_text or job.city),
            recipient_email=hr_info.hr_email,
            hr_source_page=hr_info.source_page,
            hr_verification_status=hr_info.verification_status,
            application_method=hr_info.application_method,
            application_url=cast(Optional[str], job.application_url),
            email_subject=subject,
            email_body=body,
            cover_letter=req.cover_letter,
            attachment_hash=resume.file_hash if resume else None,
            ai_match_score=eval_res["match_score"],
            approval_status="pending_review" if hr_info.application_method == "email_application" else "not_applicable",
            sending_status="draft" if hr_info.application_method == "email_application" else "ats_opened",
        )
        db.add(app)
        db.flush()
        _log_audit(db, app.id, uid, "application_prepared", "success", f"method={app.application_method}")
        db.commit()
        db.refresh(app)
        return app

    @staticmethod
    def update_draft(db: Session, user: User, app_id: str, payload: ApplicationDraftUpdate) -> JobApplication:
        uid = user.id
        app = db.query(JobApplication).filter(JobApplication.id == app_id, JobApplication.user_id == uid).first()
        if not app:
            raise HTTPException(status_code=404, detail="Application not found.")
        if app.sending_status == "sent":
            raise HTTPException(status_code=400, detail="Cannot edit an application that has already been sent.")

        if payload.email_subject is not None:
            app.email_subject = payload.email_subject
        if payload.email_body is not None:
            app.email_body = payload.email_body
        if payload.cover_letter is not None:
            app.cover_letter = payload.cover_letter
        if payload.recipient_email is not None:
            ok, _ = _validate_email_syntax_and_domain(payload.recipient_email)
            if not ok:
                raise HTTPException(status_code=400, detail="Invalid recipient HR email address or unreachable domain.")
            app.recipient_email = payload.recipient_email.strip()
            app.application_method = "email_application"
        if payload.resume_id is not None:
            resume = db.query(Resume).filter(Resume.id == payload.resume_id, Resume.user_id == uid).first()
            if not resume:
                raise HTTPException(status_code=404, detail="Selected resume not found.")
            app.resume_id = resume.id
            app.attachment_hash = resume.file_hash

        # Invalidate any prior pending approval whenever draft changes
        db.query(EmailApproval).filter(
            EmailApproval.application_id == app.id,
            EmailApproval.used_at.is_(None),
        ).update({"is_invalidated": True})

        app.approval_status = "pending_review"
        if app.sending_status in ("awaiting_confirmation", "approved"):
            app.sending_status = "draft"

        _log_audit(db, app.id, uid, "draft_updated", "success", "Previous approval invalidated.")
        db.commit()
        db.refresh(app)
        return app

    @staticmethod
    async def request_confirmation(db: Session, user: User, app_id: str, email_sender=None) -> SendConfirmationResponse:
        uid = user.id
        app = db.query(JobApplication).filter(JobApplication.id == app_id, JobApplication.user_id == uid).first()
        if not app:
            raise HTTPException(status_code=404, detail="Application not found.")
        if app.application_method != "email_application" or not app.recipient_email:
            raise HTTPException(status_code=400, detail="No verified HR email recipient; use Official ATS link.")
        if app.sending_status == "sent":
            raise HTTPException(status_code=400, detail="Application already sent.")

        conn = db.query(GmailConnection).filter(GmailConnection.user_id == uid).first()
        if not conn or conn.status != "connected":
            raise HTTPException(status_code=400, detail="Connect your Gmail account first to confirm and send applications.")

        # Invalidate old unused approvals
        db.query(EmailApproval).filter(
            EmailApproval.application_id == app.id,
            EmailApproval.used_at.is_(None),
        ).update({"is_invalidated": True})

        raw_token = secrets.token_urlsafe(32)
        token_hash = sha256_hex(raw_token)
        content_hash = _compute_content_hash(app.recipient_email, app.email_subject or "", app.email_body or "")
        expires_at = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(hours=24)

        approval = EmailApproval(
            application_id=app.id,
            user_id=uid,
            job_id=app.job_id,
            token_hash=token_hash,
            recipient_email=app.recipient_email,
            content_hash=content_hash,
            attachment_hash=app.attachment_hash,
            expires_at=expires_at,
        )
        db.add(approval)

        app.approval_status = "awaiting_confirmation"
        app.sending_status = "awaiting_confirmation"

        approve_url = f"{settings.FRONTEND_URL}/dashboard/applications?approval_app={app.id}&token={raw_token}&decision=approve"
        reject_url = f"{settings.FRONTEND_URL}/dashboard/applications?approval_app={app.id}&token={raw_token}&decision=reject"

        confirm_subject = f"Confirm your application — {app.company_name} — {app.job_title}"
        confirm_body = (
            f"Your job application is ready for review.\n\n"
            f"Company: {app.company_name}\n"
            f"Position: {app.job_title}\n"
            f"Recipient: {app.recipient_email}\n"
            f"Subject: {app.email_subject}\n\n"
            f"Please review your application and confirm whether you authorize StartupAtlas India to send it.\n\n"
            f"Approve & Send Application: {approve_url}\n"
            f"Reject Application: {reject_url}\n\n"
            f"This one-time approval link expires in 24 hours."
        )

        sender_fn = email_sender or GmailSendingService.send_message
        try:
            await sender_fn(
                db=db,
                conn=conn,
                to_email=conn.gmail_address,
                subject=confirm_subject,
                body_text=confirm_body,
            )
            _log_audit(db, app.id, uid, "confirmation_email_sent", "success", f"sent_to={conn.gmail_address}")
        except Exception as exc:
            _log_audit(db, app.id, uid, "confirmation_email_failed", "error", str(exc), str(exc))
            db.commit()
            raise HTTPException(status_code=502, detail=f"Could not send confirmation email to Gmail: {exc}")

        db.commit()
        return SendConfirmationResponse(
            application_id=app.id,
            sending_status=app.sending_status,
            approval_status=app.approval_status,
            confirmation_sent_to=conn.gmail_address,
            expires_at=expires_at,
            message="Confirmation email sent to your connected Gmail. Approve it via email or the Approval Center to send.",
        )

    @staticmethod
    async def process_approval_decision(
        db: Session,
        user: User,
        app_id: str,
        decision: str,
        raw_token: Optional[str] = None,
        email_sender=None,
    ) -> JobApplication:
        uid = user.id
        app = db.query(JobApplication).filter(JobApplication.id == app_id, JobApplication.user_id == uid).first()
        if not app:
            raise HTTPException(status_code=404, detail="Application not found.")
        if app.sending_status == "sent":
            raise HTTPException(status_code=400, detail="Application already sent; duplicate send blocked.")

        approval_q = db.query(EmailApproval).filter(
            EmailApproval.application_id == app.id,
            EmailApproval.user_id == uid,
            EmailApproval.is_invalidated == False,
            EmailApproval.used_at.is_(None),
        )
        if raw_token:
            approval_q = approval_q.filter(EmailApproval.token_hash == sha256_hex(raw_token))
        approval = approval_q.order_by(EmailApproval.created_at.desc()).first()

        if not approval:
            raise HTTPException(status_code=400, detail="No valid, active approval found. Please request confirmation again.")
        if approval.expires_at < datetime.now(timezone.utc).replace(tzinfo=None):
            app.approval_status = "expired"
            app.sending_status = "expired"
            approval.is_invalidated = True
            _log_audit(db, app.id, uid, "approval_expired", "rejected", "Approval token expired.")
            db.commit()
            raise HTTPException(status_code=400, detail="Approval token has expired. Request a new confirmation.")

        if decision == "reject":
            now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
            approval.rejected_at = now_utc
            approval.used_at = now_utc
            app.approval_status = "rejected"
            app.sending_status = "rejected"
            _log_audit(db, app.id, uid, "application_rejected", "rejected", "Candidate rejected application.")
            db.commit()
            db.refresh(app)
            return app

        if decision != "approve":
            raise HTTPException(status_code=400, detail="Decision must be 'approve' or 'reject'.")

        # Revalidate content & attachment integrity
        current_content_hash = _compute_content_hash(
            app.recipient_email or "", app.email_subject or "", app.email_body or ""
        )
        if current_content_hash != approval.content_hash or app.attachment_hash != approval.attachment_hash:
            approval.is_invalidated = True
            _log_audit(db, app.id, uid, "integrity_mismatch", "blocked", "Draft or attachment modified after approval request.")
            db.commit()
            raise HTTPException(
                status_code=409,
                detail="Draft or resume attachment changed after confirmation request. Please request a new confirmation.",
            )

        conn = db.query(GmailConnection).filter(GmailConnection.user_id == uid).first()
        if not conn or conn.status != "connected":
            raise HTTPException(status_code=400, detail="Gmail account must remain connected to send.")

        ok_hr, _ = _validate_email_syntax_and_domain(app.recipient_email or "")
        if not ok_hr:
            raise HTTPException(status_code=400, detail="HR recipient email is no longer valid.")

        # Idempotency check
        idem_key = f"{app.id}:{approval.id}"
        if app.idempotency_key == idem_key:
            raise HTTPException(status_code=409, detail="Duplicate send prevented by idempotency lock.")

        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
        approval.approved_at = now_utc
        approval.used_at = now_utc
        app.approval_status = "approved"
        app.sending_status = "sending"
        app.idempotency_key = idem_key
        db.commit()

        resume = db.query(Resume).filter(Resume.id == app.resume_id).first() if app.resume_id else None
        sender_fn = email_sender or GmailSendingService.send_message
        try:
            msg_id = await sender_fn(
                db=db,
                conn=conn,
                to_email=app.recipient_email or "",
                subject=app.email_subject or "",
                body_text=app.email_body or "",
                attachment_path=resume.storage_path if resume else None,
                attachment_filename=resume.filename if resume else None,
            )
            app.gmail_message_id = msg_id
            app.sending_status = "sent"
            app.submitted_at = datetime.now(timezone.utc).replace(tzinfo=None)
            _log_audit(db, app.id, uid, "gmail_sent", "success", f"gmail_message_id={msg_id}")
            owner = db.query(User).filter(User.id == uid).first()
            ApplicationTrackingService.record_status_change(
                db=db,
                app=app,
                new_status="application_submitted",
                update_source="email_delivery",
                updated_by_user_id=uid,
                updated_by_role="system",
                notes=f"Sent via approved Gmail workflow (message_id={msg_id}).",
                evidence_ref=msg_id,
                notify_user=owner,
                commit=False,
            )
        except Exception as exc:
            app.sending_status = "delivery_failure"
            app.error_message = str(exc)
            _log_audit(db, app.id, uid, "gmail_send_failed", "error", "Gmail send failed.", str(exc))

        db.commit()
        db.refresh(app)
        return app

    @staticmethod
    def record_status_change(
        db: Session,
        app: JobApplication,
        new_status: str,
        update_source: str,
        updated_by_user_id: Optional[str] = None,
        updated_by_role: str = "system",
        notes: Optional[str] = None,
        evidence_ref: Optional[str] = None,
        interview_date: Optional[str] = None,
        notify_user: Optional[User] = None,
        commit: bool = True,
    ) -> ApplicationStatusEvent:
        if new_status not in VALID_APPLICATION_STATUSES:
            raise HTTPException(status_code=400, detail=f"Unsupported application status: {new_status}")

        prev_status = app.application_status or "ready_to_apply"
        if prev_status == new_status:
            # Idempotent: avoid duplicate transitions/notifications
            existing = (
                db.query(ApplicationStatusEvent)
                .filter(
                    ApplicationStatusEvent.application_id == app.id,
                    ApplicationStatusEvent.new_status == new_status,
                )
                .order_by(ApplicationStatusEvent.created_at.desc())
                .first()
            )
            if existing:
                return existing

        allowed = ALLOWED_TRANSITIONS.get(prev_status, set())
        if prev_status != new_status and new_status not in allowed:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid status transition from '{prev_status}' to '{new_status}'.",
            )

        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
        app.application_status = new_status
        app.status_updated_at = now_utc
        app.status_source = update_source
        if interview_date is not None:
            app.interview_date = interview_date
        if new_status == "application_submitted":
            if not app.submitted_at:
                app.submitted_at = now_utc
            if update_source == "candidate":
                app.external_confirmed_at = now_utc
        if new_status == "employer_viewed" and not app.employer_viewed_at:
            app.employer_viewed_at = now_utc

        event = ApplicationStatusEvent(
            application_id=app.id,
            previous_status=prev_status,
            new_status=new_status,
            event_type=f"status_{new_status}",
            update_source=update_source,
            updated_by_user_id=updated_by_user_id,
            updated_by_role=updated_by_role,
            notes=notes,
            evidence_ref=evidence_ref,
        )
        db.add(event)
        db.flush()

        _log_audit(
            db,
            app.id,
            app.user_id,
            f"status_changed_{new_status}",
            "success",
            f"{prev_status} -> {new_status} via {update_source}",
        )

        if notify_user is not None:
            ApplicationNotificationService.notify_status_change(db, notify_user, app, event)

        if commit:
            db.commit()
            db.refresh(event)
        return event

    @staticmethod
    def confirm_external_submission(
        db: Session, user: User, app_id: str, submitted: bool, notes: Optional[str] = None
    ) -> JobApplication:
        app = db.query(JobApplication).filter(JobApplication.id == app_id, JobApplication.user_id == user.id).first()
        if not app:
            raise HTTPException(status_code=404, detail="Application not found.")

        target_status = "application_submitted" if submitted else "ready_to_apply"
        if submitted:
            app.sending_status = "ats_submitted"
        else:
            app.sending_status = "ats_opened"
            app.submitted_at = None
            app.external_confirmed_at = None

        ApplicationTrackingService.record_status_change(
            db=db,
            app=app,
            new_status=target_status,
            update_source="candidate",
            updated_by_user_id=user.id,
            updated_by_role="candidate",
            notes=notes or ("Candidate confirmed external ATS submission." if submitted else "Candidate reverted submission confirmation."),
            notify_user=user if submitted else None,
            commit=True,
        )
        db.refresh(app)
        return app

    @staticmethod
    def withdraw_application(
        db: Session, user: User, app_id: str, notes: Optional[str] = None
    ) -> JobApplication:
        app = db.query(JobApplication).filter(JobApplication.id == app_id, JobApplication.user_id == user.id).first()
        if not app:
            raise HTTPException(status_code=404, detail="Application not found.")
        ApplicationTrackingService.record_status_change(
            db=db,
            app=app,
            new_status="withdrawn",
            update_source="candidate",
            updated_by_user_id=user.id,
            updated_by_role="candidate",
            notes=notes or "Candidate withdrew application.",
            notify_user=user,
            commit=True,
        )
        db.refresh(app)
        return app

    @staticmethod
    def get_dashboard(
        db: Session,
        user: User,
        q: Optional[str] = None,
        status: Optional[str] = None,
        sort: str = "newest",
    ) -> ApplicationsDashboardResponse:
        all_apps = (
            db.query(JobApplication)
            .filter(JobApplication.user_id == user.id)
            .order_by(JobApplication.updated_at.desc())
            .all()
        )
        filtered = list(all_apps)
        if q and q.strip():
            term = q.strip().lower()
            filtered = [
                a for a in filtered
                if term in (a.job_title or "").lower() or term in (a.company_name or "").lower()
            ]
        if status and status.strip():
            st = status.strip().lower()
            filtered = [a for a in filtered if (a.application_status or "ready_to_apply").lower() == st]
        if sort == "oldest":
            filtered.sort(key=lambda a: a.created_at)

        unread_notifs = (
            db.query(ApplicationNotification)
            .filter(
                ApplicationNotification.user_id == user.id,
                ApplicationNotification.is_read == False,
            )
            .count()
        )

        def _count_status(s: str) -> int:
            return sum(1 for a in all_apps if (a.application_status or "ready_to_apply") == s)

        return ApplicationsDashboardResponse(
            total_applications=len(all_apps),
            draft_count=sum(1 for a in all_apps if a.sending_status == "draft"),
            awaiting_confirmation_count=sum(1 for a in all_apps if a.sending_status == "awaiting_confirmation"),
            approved_count=sum(1 for a in all_apps if a.approval_status == "approved"),
            sent_count=sum(1 for a in all_apps if a.sending_status == "sent"),
            failed_count=sum(1 for a in all_apps if a.sending_status == "delivery_failure"),
            rejected_count=_count_status("rejected") or sum(1 for a in all_apps if a.sending_status == "rejected"),
            ats_opened_count=sum(1 for a in all_apps if a.sending_status == "ats_opened"),
            saved_count=_count_status("saved"),
            ready_to_apply_count=_count_status("ready_to_apply"),
            submitted_count=_count_status("application_submitted"),
            viewed_count=_count_status("employer_viewed"),
            under_review_count=_count_status("under_review"),
            shortlisted_count=_count_status("shortlisted"),
            interview_count=_count_status("interview_scheduled") + _count_status("interview_completed"),
            offer_count=_count_status("offer_received"),
            selected_count=_count_status("selected"),
            withdrawn_count=_count_status("withdrawn"),
            unread_notifications_count=unread_notifs,
            items=[ApplicationResponse.model_validate(a) for a in filtered],
        )
