import base64
import hashlib
from cryptography.fernet import Fernet, InvalidToken
from app.core.config import settings
from app.core.logging import logger


def _get_fernet() -> Fernet:
    """
    Returns a Fernet instance using TOKEN_ENCRYPTION_KEY if provided,
    otherwise derives a deterministic 32-byte key from JWT_SECRET_KEY for dev.
    """
    raw_key = settings.TOKEN_ENCRYPTION_KEY
    if raw_key:
        try:
            return Fernet(raw_key.encode("utf-8"))
        except Exception:
            digest = hashlib.sha256(raw_key.encode("utf-8")).digest()
            return Fernet(base64.urlsafe_b64encode(digest))

    logger.warning("TOKEN_ENCRYPTION_KEY not set; deriving fallback key from JWT_SECRET_KEY.")
    digest = hashlib.sha256(settings.JWT_SECRET_KEY.encode("utf-8")).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt_secret(plaintext: str) -> str:
    if not plaintext:
        return ""
    return _get_fernet().encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_secret(ciphertext: str) -> str:
    if not ciphertext:
        return ""
    try:
        return _get_fernet().decrypt(ciphertext.encode("utf-8")).decode("utf-8")
    except InvalidToken:
        raise ValueError("Failed to decrypt stored token; encryption key mismatch or corrupted data.")


def sha256_hex(data: bytes | str) -> str:
    if isinstance(data, str):
        data = data.encode("utf-8")
    return hashlib.sha256(data).hexdigest()
