import base64
import mimetypes
import os
import secrets
from datetime import datetime, timedelta
from email.message import EmailMessage
from typing import Optional, Tuple
from urllib.parse import urlencode

import httpx
import jwt
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.encryption import decrypt_secret, encrypt_secret
from app.core.logging import logger
from app.models.gmail import GmailConnection
from app.models.user import User

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo"
GMAIL_SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"

GMAIL_SCOPES = [
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/userinfo.email",
]


class GmailOAuthService:
    @staticmethod
    def is_configured() -> bool:
        return bool(settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET)

    @staticmethod
    def build_auth_url(user: User) -> str:
        if not GmailOAuthService.is_configured():
            raise HTTPException(
                status_code=503,
                detail="Gmail OAuth is not configured on the server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.",
            )

        state_payload = {
            "sub": user.id,
            "nonce": secrets.token_urlsafe(16),
            "purpose": "gmail_oauth",
            "exp": datetime.utcnow() + timedelta(minutes=15),
        }
        state_token = jwt.encode(state_payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)

        params = {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            "response_type": "code",
            "scope": " ".join(GMAIL_SCOPES),
            "access_type": "offline",
            "prompt": "consent",
            "include_granted_scopes": "true",
            "state": state_token,
        }
        return f"{GOOGLE_AUTH_URL}?{urlencode(params)}"

    @staticmethod
    def verify_state(state_token: str) -> str:
        try:
            payload = jwt.decode(state_token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
            if payload.get("purpose") != "gmail_oauth" or not payload.get("sub"):
                raise HTTPException(status_code=400, detail="Invalid OAuth state.")
            return payload["sub"]
        except jwt.PyJWTError:
            raise HTTPException(status_code=400, detail="Expired or invalid OAuth state token.")

    @staticmethod
    async def handle_callback(db: Session, code: str, state: str) -> GmailConnection:
        if not GmailOAuthService.is_configured():
            raise HTTPException(status_code=503, detail="Gmail OAuth is not configured.")

        user_id = GmailOAuthService.verify_state(state)
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found for OAuth callback.")

        async with httpx.AsyncClient(timeout=15.0) as client:
            token_resp = await client.post(
                GOOGLE_TOKEN_URL,
                data={
                    "code": code,
                    "client_id": settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET,
                    "redirect_uri": settings.GOOGLE_REDIRECT_URI,
                    "grant_type": "authorization_code",
                },
            )
            if token_resp.status_code != 200:
                logger.error(f"Google OAuth token exchange failed: {token_resp.text}")
                raise HTTPException(status_code=400, detail="Failed to exchange Google OAuth authorization code.")

            token_data = token_resp.json()
            access_token = token_data.get("access_token")
            refresh_token = token_data.get("refresh_token")
            expires_in = int(token_data.get("expires_in", 3600))
            scope_str = token_data.get("scope", " ".join(GMAIL_SCOPES))

            if not access_token:
                raise HTTPException(status_code=400, detail="Google OAuth did not return an access token.")

            info_resp = await client.get(
                GOOGLE_USERINFO_URL,
                headers={"Authorization": f"Bearer {access_token}"},
            )
            if info_resp.status_code != 200:
                raise HTTPException(status_code=400, detail="Failed to verify connected Gmail address.")
            gmail_address = info_resp.json().get("email")
            if not gmail_address:
                raise HTTPException(status_code=400, detail="Gmail address missing from Google userinfo.")

        conn = db.query(GmailConnection).filter(GmailConnection.user_id == user.id).first()
        if not conn:
            conn = GmailConnection(user_id=user.id, gmail_address=gmail_address)
            db.add(conn)

        conn.gmail_address = gmail_address
        conn.encrypted_access_token = encrypt_secret(access_token)
        if refresh_token:
            conn.encrypted_refresh_token = encrypt_secret(refresh_token)
        conn.token_expiry = datetime.utcnow() + timedelta(seconds=expires_in)
        conn.scopes = scope_str
        conn.status = "connected"
        conn.last_authorized_at = datetime.utcnow()
        conn.last_error = None

        db.commit()
        db.refresh(conn)
        return conn

    @staticmethod
    async def get_valid_access_token(db: Session, conn: GmailConnection) -> str:
        if conn.status != "connected":
            raise HTTPException(status_code=400, detail="Gmail account is not connected.")

        access_token = decrypt_secret(conn.encrypted_access_token or "")
        if conn.token_expiry and conn.token_expiry > datetime.utcnow() + timedelta(seconds=60) and access_token:
            return access_token

        refresh_token = decrypt_secret(conn.encrypted_refresh_token or "")
        if not refresh_token or not GmailOAuthService.is_configured():
            conn.status = "expired"
            conn.last_error = "Refresh token unavailable; please reconnect Gmail."
            db.commit()
            raise HTTPException(status_code=401, detail="Gmail authorization expired. Please reconnect Gmail.")

        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                GOOGLE_TOKEN_URL,
                data={
                    "client_id": settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET,
                    "refresh_token": refresh_token,
                    "grant_type": "refresh_token",
                },
            )
            if resp.status_code != 200:
                conn.status = "expired"
                conn.last_error = "Failed to refresh Gmail access token."
                db.commit()
                raise HTTPException(status_code=401, detail="Failed to refresh Gmail token. Please reconnect Gmail.")

            data = resp.json()
            new_access = data.get("access_token")
            expires_in = int(data.get("expires_in", 3600))
            conn.encrypted_access_token = encrypt_secret(new_access)
            conn.token_expiry = datetime.utcnow() + timedelta(seconds=expires_in)
            conn.last_error = None
            db.commit()
            return new_access

    @staticmethod
    def disconnect(db: Session, user: User) -> None:
        conn = db.query(GmailConnection).filter(GmailConnection.user_id == user.id).first()
        if conn:
            conn.encrypted_access_token = None
            conn.encrypted_refresh_token = None
            conn.status = "disconnected"
            conn.last_error = None
            db.commit()


class GmailSendingService:
    @staticmethod
    def build_raw_mime(
        sender_email: str,
        to_email: str,
        subject: str,
        body_text: str,
        attachment_path: Optional[str] = None,
        attachment_filename: Optional[str] = None,
    ) -> str:
        msg = EmailMessage()
        msg["From"] = sender_email
        msg["To"] = to_email
        msg["Subject"] = subject
        msg.set_content(body_text)

        if attachment_path and os.path.exists(attachment_path):
            mime_type, _ = mimetypes.guess_type(attachment_filename or attachment_path)
            maintype, subtype = (mime_type or "application/octet-stream").split("/", 1)
            with open(attachment_path, "rb") as f:
                data = f.read()
            msg.add_attachment(
                data,
                maintype=maintype,
                subtype=subtype,
                filename=attachment_filename or os.path.basename(attachment_path),
            )

        return base64.urlsafe_b64encode(msg.as_bytes()).decode("utf-8")

    @staticmethod
    async def send_message(
        db: Session,
        conn: GmailConnection,
        to_email: str,
        subject: str,
        body_text: str,
        attachment_path: Optional[str] = None,
        attachment_filename: Optional[str] = None,
    ) -> str:
        access_token = await GmailOAuthService.get_valid_access_token(db, conn)
        raw_b64 = GmailSendingService.build_raw_mime(
            sender_email=conn.gmail_address,
            to_email=to_email,
            subject=subject,
            body_text=body_text,
            attachment_path=attachment_path,
            attachment_filename=attachment_filename,
        )

        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                GMAIL_SEND_URL,
                headers={"Authorization": f"Bearer {access_token}"},
                json={"raw": raw_b64},
            )
            if resp.status_code not in (200, 201):
                logger.error(f"Gmail API send error ({resp.status_code}): {resp.text}")
                raise HTTPException(
                    status_code=502,
                    detail=f"Gmail API rejected send request ({resp.status_code}).",
                )
            payload = resp.json()
            return payload.get("id", "")
