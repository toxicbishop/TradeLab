"""
server/auth.py
--------------
FastAPI authentication helpers:
1. Local Firebase ID token verification using Google's cached X.509 certificates
   via `google.oauth2.id_token.verify_firebase_token` (no per-request HTTP
   roundtrip to Identity Toolkit and no service-account JSON required).
2. Signed HttpOnly session cookie (`tradelab_session`) issued on `/auth/session`
   and verified with constant-time HMAC-SHA256.
"""

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Optional

import requests as _http
from fastapi import Cookie, Header, HTTPException
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

SESSION_COOKIE_NAME = "tradelab_session"
SESSION_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days

# Ephemeral per-process fallback when SESSION_SECRET is not set in environment.
_EPHEMERAL_SECRET = secrets.token_urlsafe(32)
_GOOGLE_REQUEST = google_requests.Request()
_LOOKUP_URL = "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key={key}"


def _get_session_secret() -> bytes:
    secret = os.environ.get("SESSION_SECRET") or _EPHEMERAL_SECRET
    return secret.encode("utf-8")


def _get_firebase_project_id() -> str:
    return (
        os.environ.get("FIREBASE_PROJECT_ID")
        or os.environ.get("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "")
    ).strip()


def _get_firebase_api_key() -> str:
    return (
        os.environ.get("FIREBASE_API_KEY")
        or os.environ.get("NEXT_PUBLIC_FIREBASE_API_KEY", "")
    ).strip()


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode((data + padding).encode("ascii"))


def create_session_token(user: dict, ttl_seconds: int = SESSION_TTL_SECONDS) -> str:
    payload = {
        "uid": user["uid"],
        "email": user.get("email", ""),
        "name": user.get("name", ""),
        "exp": int(time.time()) + ttl_seconds,
    }
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    encoded = _b64url_encode(raw)
    sig = hmac.new(_get_session_secret(), encoded.encode("ascii"), hashlib.sha256).digest()
    return f"{encoded}.{_b64url_encode(sig)}"


def verify_session_token(token: str) -> Optional[dict]:
    if not token or "." not in token:
        return None
    try:
        encoded, sig_b64 = token.split(".", 1)
        expected_sig = hmac.new(
            _get_session_secret(), encoded.encode("ascii"), hashlib.sha256
        ).digest()
        provided_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, provided_sig):
            return None
        payload = json.loads(_b64url_decode(encoded).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        uid = payload.get("uid")
        if not uid:
            return None
        return {
            "uid": uid,
            "email": payload.get("email", ""),
            "name": payload.get("name", ""),
        }
    except Exception:
        return None


def verify_firebase_id_token(token: str) -> dict:
    """
    Verifies a Firebase ID token locally using Google's cached public certs
    when FIREBASE_PROJECT_ID / NEXT_PUBLIC_FIREBASE_PROJECT_ID is configured,
    falling back to the Identity Toolkit lookup API if only API key is present.
    """
    project_id = _get_firebase_project_id()
    if project_id:
        try:
            claims = google_id_token.verify_firebase_token(
                token, _GOOGLE_REQUEST, audience=project_id
            )
            uid = claims.get("user_id") or claims.get("sub")
            if not uid:
                raise HTTPException(status_code=401, detail="Token resolved to no user.")
            return {
                "uid": uid,
                "email": claims.get("email", ""),
                "name": claims.get("name", ""),
            }
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(status_code=401, detail="Invalid or expired Firebase token.")

    firebase_api_key = _get_firebase_api_key()
    if not firebase_api_key:
        raise HTTPException(
            status_code=500,
            detail="Server is missing FIREBASE_PROJECT_ID / FIREBASE_API_KEY.",
        )

    try:
        resp = _http.post(
            _LOOKUP_URL.format(key=firebase_api_key),
            json={"idToken": token},
            timeout=5,
        )
    except _http.exceptions.Timeout:
        raise HTTPException(status_code=401, detail="Token verification timed out.")
    except _http.exceptions.RequestException as exc:
        raise HTTPException(status_code=401, detail=f"Token verification network error: {exc}")

    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid or expired Firebase token.")

    users = resp.json().get("users", [])
    if not users:
        raise HTTPException(status_code=401, detail="Token resolved to no user.")

    user = users[0]
    return {
        "uid": user["localId"],
        "email": user.get("email", ""),
        "name": user.get("displayName", ""),
    }


def get_current_user(
    tradelab_session: Optional[str] = Cookie(default=None, alias=SESSION_COOKIE_NAME),
    authorization: Optional[str] = Header(default=None),
) -> dict:
    """
    Authenticates requests from either the signed HttpOnly `tradelab_session`
    cookie (preferred for browser sessions) or `Authorization: Bearer <idToken>`.
    """
    if tradelab_session:
        session_user = verify_session_token(tradelab_session)
        if session_user:
            return session_user

    if authorization:
        if not authorization.startswith("Bearer "):
            raise HTTPException(
                status_code=401,
                detail="Authorization header must be 'Bearer <token>'.",
            )
        token = authorization[len("Bearer "):]
        return verify_firebase_id_token(token)

    raise HTTPException(status_code=401, detail="Authentication required.")
