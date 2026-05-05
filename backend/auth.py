"""
認証共通ユーティリティ（パスワードハッシュ・JWT）。
"""
import os
from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
from fastapi import Cookie, Depends, Header, HTTPException, status
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from database import get_session

# JWT シークレットは起動時に環境変数か自動生成で設定する
_JWT_SECRET: str = os.environ.get("PASSVAULT_JWT_SECRET", "")
_JWT_ALGORITHM = "HS256"
_JWT_EXPIRE_HOURS = 24


def _get_secret() -> str:
    global _JWT_SECRET
    if not _JWT_SECRET:
        # 永続化しないため再起動でセッション無効になる（個人用途では許容）
        _JWT_SECRET = os.urandom(32).hex()
    return _JWT_SECRET


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def create_jwt(data: dict) -> str:
    payload = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(hours=_JWT_EXPIRE_HOURS)
    payload["exp"] = expire
    return jwt.encode(payload, _get_secret(), algorithm=_JWT_ALGORITHM)


def verify_jwt(token: str) -> dict:
    try:
        return jwt.decode(token, _get_secret(), algorithms=[_JWT_ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")


def get_current_user(access_token: Optional[str] = Cookie(default=None)) -> dict:
    if not access_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    return verify_jwt(access_token)


def verify_api_key(plain_key: str, db: Session) -> dict:
    """APIキーを検証し、認証情報 dict を返す。"""
    from models import ApiKey  # 循環インポート回避のためローカルインポート

    prefix = plain_key[:8]
    candidates = db.query(ApiKey).filter(ApiKey.key_prefix == prefix).all()
    for candidate in candidates:
        if bcrypt.checkpw(plain_key.encode("utf-8"), candidate.key_hash.encode("utf-8")):
            now = datetime.now(timezone.utc).replace(tzinfo=None)
            if candidate.expires_at and candidate.expires_at < now:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="API key expired",
                )
            candidate.last_used_at = now
            db.commit()
            return {"sub": "api_key", "key_id": candidate.id, "scope": candidate.scope}
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid API key")


def get_current_user_or_api_key(
    authorization: Optional[str] = Header(default=None),
    access_token: Optional[str] = Cookie(default=None),
    db: Session = Depends(get_session),
) -> dict:
    """Cookie JWT または APIキー Bearer のどちらかで認証を通す。"""
    if authorization and authorization.startswith("Bearer pvk_"):
        plain_key = authorization[len("Bearer "):]
        return verify_api_key(plain_key, db)
    if access_token:
        return verify_jwt(access_token)
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")


def require_write_scope(
    auth: dict = Depends(get_current_user_or_api_key),
) -> dict:
    """read スコープの APIキーによる書き込み操作を拒否する。"""
    if auth.get("scope") == "read":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Read-only API key: write operation not permitted",
        )
    return auth

