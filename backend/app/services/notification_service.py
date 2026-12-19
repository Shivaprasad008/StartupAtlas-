import smtplib
from datetime import datetime, timedelta
from email.message import EmailMessage
from typing import Optional, Tuple

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.logging import logger
from app.models.application import (
    ApplicationNotification,
    ApplicationStatusEvent,
    JobApplication,
    NotificationPreference,
)
from app.models.user import User
from app.schemas.applications import (
    NotificationPreferenceSchema,
    NotificationsFeedResponse,
    ApplicationNotificationItem,
)

STATUS_NOTIFICATION_COPY = {
    "application_submitted": (
        "Application Recorded",
        "Your application for {title} at {company} has been recorded.",
    ),
    "employer_viewed": (
        "Employer Viewed Application",
        "An employer/integration update shows your application for {title} at {company} was viewed.",
    ),
    "under_review": (
        "Application Under Review",
        "Your application for {title} at {company} is now marked Under Review.",
    ),
    "shortlisted": (
        "Application Shortlisted",
        "Your application for {title} at {company} has been marked Shortlisted. Check StartupAtlas for details.",
    ),
    "interview_scheduled": (
        "Interview Scheduled",
        "An interview has been scheduled for {title} at {company}. Open StartupAtlas to review the details.",
    ),
    "interview_completed": (
        "Interview Completed",
        "Your interview for {title} at {company} has been marked completed.",
    ),
    "offer_received": (
        "Offer Recorded",
        "Your application status for {title} at {company} has been updated to Offer Received.",
    ),
    "selected": (
        "Selection Recorded",
        "Your application status for {title} at {company} has been updated to Selected.",
    ),
    "rejected": (
        "Application Status Updated",
        "Your application status for {title} at {company} has been updated to Rejected.",
    ),
    "withdrawn": (
        "Application Withdrawn",
        "Your application for {title} at {company} has been marked Withdrawn.",
    ),
}


class ApplicationNotificationService:
    @staticmethod
    def get_or_create_preferences(db: Session, user_id: str) -> NotificationPreference:
        pref = (
            db.query(NotificationPreference)
            .filter(NotificationPreference.user_id == user_id)
            .first()
        )
        if not pref:
            pref = NotificationPreference(user_id=user_id)
            db.add(pref)
            db.commit()
            db.refresh(pref)
        return pref

    @staticmethod
    def update_preferences(
        db: Session, user_id: str, payload: NotificationPreferenceSchema
    ) -> NotificationPreference:
        pref = ApplicationNotificationService.get_or_create_preferences(db, user_id)
        pref.email_enabled = payload.email_enabled
        pref.in_app_enabled = payload.in_app_enabled
        pref.notify_on_submitted = payload.notify_on_submitted
        pref.notify_on_under_review = payload.notify_on_under_review
        pref.notify_on_shortlisted = payload.notify_on_shortlisted
        pref.notify_on_interview = payload.notify_on_interview
        pref.notify_on_decision = payload.notify_on_decision
        db.commit()
        db.refresh(pref)
        return pref

    @staticmethod
    def _should_notify_status(pref: NotificationPreference, status_key: str) -> bool:
        if status_key == "application_submitted":
            return pref.notify_on_submitted
        if status_key in ("employer_viewed", "under_review"):
            return pref.notify_on_under_review
        if status_key == "shortlisted":
            return pref.notify_on_shortlisted
        if status_key in ("interview_scheduled", "interview_completed"):
            return pref.notify_on_interview
        if status_key in ("offer_received", "selected", "rejected"):
            return pref.notify_on_decision
        return True

    @staticmethod
    def _send_smtp_email(recipient: str, subject: str, body: str) -> Tuple[str, Optional[str], Optional[str]]:
        if not settings.SMTP_HOST:
            return "logged_no_smtp", None, None

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.SMTP_FROM_EMAIL
        msg["To"] = recipient
        msg.set_content(body)

        try:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=8) as server:
                if settings.SMTP_PORT == 587:
                    server.starttls()
                if settings.SMTP_USER and settings.SMTP_PASSWORD:
                    server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.send_message(msg)
            return "sent", f"smtp-{int(datetime.utcnow().timestamp())}", None
        except Exception as exc:
            logger.warning(f"SMTP notification send failed: {exc}")
            return "failed", None, str(exc)

    @staticmethod
    def notify_status_change(
        db: Session,
        user: User,
        application: JobApplication,
        event: ApplicationStatusEvent,
    ) -> Optional[ApplicationNotification]:
        if event.new_status not in STATUS_NOTIFICATION_COPY:
            return None

        pref = ApplicationNotificationService.get_or_create_preferences(db, user.id)
        if not pref.in_app_enabled and not pref.email_enabled:
            return None
        if not ApplicationNotificationService._should_notify_status(pref, event.new_status):
            return None

        # Deduplicate identical recent notifications
        recent_cutoff = datetime.utcnow() - timedelta(minutes=2)
        existing_dup = (
            db.query(ApplicationNotification)
            .filter(
                ApplicationNotification.application_id == application.id,
                ApplicationNotification.notification_type == event.new_status,
                ApplicationNotification.created_at >= recent_cutoff,
            )
            .first()
        )
        if existing_dup:
            return existing_dup

        title_tpl, msg_tpl = STATUS_NOTIFICATION_COPY[event.new_status]
        title = title_tpl
        message = msg_tpl.format(title=application.job_title, company=application.company_name)
        if event.new_status == "interview_scheduled" and application.interview_date:
            message += f" Interview date: {application.interview_date}."

        delivery_status = "skipped_preference"
        provider_msg_id: Optional[str] = None
        err_details: Optional[str] = None
        sent_at: Optional[datetime] = None

        if pref.email_enabled and user.email:
            email_body = (
                f"{message}\n\n"
                f"Update source: {event.update_source}\n"
                f"Note: This is an automated status update from StartupAtlas India regarding your tracked application.\n"
                f"Open your Applications dashboard: {settings.FRONTEND_URL.rstrip('/')}/dashboard/applications?app={application.id}"
            )
            delivery_status, provider_msg_id, err_details = ApplicationNotificationService._send_smtp_email(
                user.email,
                f"[StartupAtlas] {title}: {application.job_title} at {application.company_name}",
                email_body,
            )
            if delivery_status == "sent":
                sent_at = datetime.utcnow()

        notif = ApplicationNotification(
            user_id=user.id,
            application_id=application.id,
            status_event_id=event.id,
            recipient_email=user.email or "",
            notification_type=event.new_status,
            title=title,
            message=message,
            is_read=not pref.in_app_enabled,
            delivery_status=delivery_status,
            provider_message_id=provider_msg_id,
            retry_count=1 if delivery_status == "failed" else 0,
            error_details=err_details,
            sent_at=sent_at,
        )
        db.add(notif)
        db.flush()
        return notif

    @staticmethod
    def get_feed(db: Session, user_id: str, limit: int = 30) -> NotificationsFeedResponse:
        items = (
            db.query(ApplicationNotification)
            .filter(ApplicationNotification.user_id == user_id)
            .order_by(ApplicationNotification.created_at.desc())
            .limit(limit)
            .all()
        )
        unread = (
            db.query(ApplicationNotification)
            .filter(
                ApplicationNotification.user_id == user_id,
                ApplicationNotification.is_read == False,
            )
            .count()
        )
        return NotificationsFeedResponse(
            unread_count=unread,
            total=len(items),
            items=[ApplicationNotificationItem.model_validate(i) for i in items],
        )

    @staticmethod
    def mark_read(db: Session, user_id: str, notif_id: str) -> None:
        notif = (
            db.query(ApplicationNotification)
            .filter(ApplicationNotification.id == notif_id, ApplicationNotification.user_id == user_id)
            .first()
        )
        if notif:
            notif.is_read = True
            db.commit()

    @staticmethod
    def mark_all_read(db: Session, user_id: str) -> None:
        (
            db.query(ApplicationNotification)
            .filter(ApplicationNotification.user_id == user_id, ApplicationNotification.is_read == False)
            .update({"is_read": True})
        )
        db.commit()
