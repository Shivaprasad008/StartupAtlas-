from fastapi import APIRouter, Depends, Query
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.gmail import GmailConnection
from app.models.user import User
from app.schemas.applications import GmailAuthUrlResponse, GmailStatusResponse
from app.services.gmail_service import GmailOAuthService

router = APIRouter()


@router.get("/status", response_model=GmailStatusResponse)
def get_gmail_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conn = db.query(GmailConnection).filter(GmailConnection.user_id == current_user.id).first()
    if not conn or conn.status == "disconnected":
        return GmailStatusResponse(
            connected=False,
            oauth_configured=GmailOAuthService.is_configured(),
            status="disconnected",
        )
    return GmailStatusResponse(
        connected=conn.status == "connected",
        oauth_configured=GmailOAuthService.is_configured(),
        gmail_address=conn.gmail_address,
        status=conn.status,
        scopes=conn.scopes,
        last_authorized_at=conn.last_authorized_at,
        last_error=conn.last_error,
    )


@router.get("/connect", response_model=GmailAuthUrlResponse)
def start_gmail_oauth(current_user: User = Depends(get_current_user)):
    auth_url = GmailOAuthService.build_auth_url(current_user)
    return GmailAuthUrlResponse(auth_url=auth_url)


@router.get("/callback")
async def gmail_oauth_callback(
    code: str = Query(...),
    state: str = Query(...),
    db: Session = Depends(get_db),
):
    await GmailOAuthService.handle_callback(db, code, state)
    return RedirectResponse(url=f"{settings.FRONTEND_URL}/dashboard/applications?gmail=connected")


@router.post("/disconnect")
def disconnect_gmail(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    GmailOAuthService.disconnect(db, current_user)
    return {"success": True, "message": "Gmail disconnected."}
