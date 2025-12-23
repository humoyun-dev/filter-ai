import time
import logging
from typing import Optional

import httpx
from fastapi import Depends, HTTPException, Request, status
from jose import jwk, jwt
from jose.utils import base64url_decode
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.app.core.config import settings
from apps.api.app.db.models import User
from apps.api.app.db.session import get_session

logger = logging.getLogger(__name__)

_jwks_cache: dict | None = None
_jwks_cached_at: float = 0.0
JWKS_TTL = 300


async def _get_jwks() -> dict:
    global _jwks_cache, _jwks_cached_at
    if _jwks_cache and time.time() - _jwks_cached_at < JWKS_TTL:
        return _jwks_cache
    async with httpx.AsyncClient(timeout=5) as client:
        resp = await client.get(settings.clerk_jwks_url)
        resp.raise_for_status()
        _jwks_cache = resp.json()
        _jwks_cached_at = time.time()
        return _jwks_cache


def _verify_signature(token: str, jwks: dict) -> dict:
    headers = jwt.get_unverified_header(token)
    kid = headers.get("kid")
    keys = jwks.get("keys", [])
    public_key = next((k for k in keys if k.get("kid") == kid), None)
    if not public_key:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    message, encoded_sig = token.rsplit(".", 1)
    decoded_sig = base64url_decode(encoded_sig.encode())
    key = jwk.construct(public_key)
    if not key.verify(message.encode(), decoded_sig):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Invalid signature")
    claims = jwt.get_unverified_claims(token)
    now = time.time()
    if claims.get("exp") and now > claims["exp"]:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Token expired")
    if claims.get("nbf") and now < claims["nbf"]:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Token not active")
    if settings.clerk_issuer and claims.get("iss") != settings.clerk_issuer:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Invalid issuer")
    aud = claims.get("aud")
    if settings.clerk_audience and aud and settings.clerk_audience not in ([aud] if isinstance(aud, str) else aud):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Invalid audience")
    return claims


async def get_current_user(
    request: Request, session: AsyncSession = Depends(get_session)
) -> User:
    if settings.auth_mode == "dev":
        clerk_user_id = settings.dev_dummy_user_id
        result = await session.execute(select(User).where(User.clerk_user_id == clerk_user_id))
        user = result.scalar_one_or_none()
        if not user:
            user = User(clerk_user_id=clerk_user_id, role=settings.dev_dummy_user_role)
            session.add(user)
            await session.commit()
            await session.refresh(user)
        request.state.user_id = user.id
        return user

    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Missing token")
    token = auth_header.split(" ", 1)[1]
    jwks = await _get_jwks()
    claims = _verify_signature(token, jwks)
    clerk_user_id = claims.get("sub")
    if not clerk_user_id:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload")
    result = await session.execute(select(User).where(User.clerk_user_id == clerk_user_id))
    user = result.scalar_one_or_none()
    if not user:
        user = User(clerk_user_id=clerk_user_id, email=claims.get("email"))
        session.add(user)
        await session.commit()
        await session.refresh(user)
    request.state.user_id = user.id
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail="Forbidden")
    return user
