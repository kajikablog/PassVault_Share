"""
APIキー管理ルーター: 生成・一覧・削除。
"""
import secrets
from datetime import datetime, timezone
from typing import List, Optional

import bcrypt
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_session
from models import ApiKey

router = APIRouter()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


# ──────────────────────────────────────────────
# Schemas
# ──────────────────────────────────────────────

class ApiKeyCreate(BaseModel):
    name: str
    scope: str = "write"
    expires_at: Optional[datetime] = None


class ApiKeyResponse(BaseModel):
    id: int
    name: str
    key_prefix: str
    scope: str
    expires_at: Optional[datetime]
    last_used_at: Optional[datetime]
    created_at: datetime

    model_config = {"from_attributes": True}


class ApiKeyCreateResponse(BaseModel):
    id: int
    name: str
    key: str
    key_prefix: str
    scope: str
    expires_at: Optional[datetime]
    created_at: datetime


# ──────────────────────────────────────────────
# Endpoints
# ──────────────────────────────────────────────

@router.get("", response_model=List[ApiKeyResponse])
def list_api_keys(
    db: Session = Depends(get_session),
    _=Depends(get_current_user),
):
    return db.query(ApiKey).order_by(ApiKey.created_at.desc()).all()


@router.post("", response_model=ApiKeyCreateResponse, status_code=status.HTTP_201_CREATED)
def create_api_key(
    req: ApiKeyCreate,
    db: Session = Depends(get_session),
    _=Depends(get_current_user),
):
    if req.scope not in ("read", "write"):
        raise HTTPException(status_code=422, detail="scope must be 'read' or 'write'")

    # "pvk_" + 32文字の16進数 = 36文字
    plain_key = "pvk_" + secrets.token_hex(16)
    key_prefix = plain_key[:8]  # "pvk_xxxx"
    key_hash = bcrypt.hashpw(plain_key.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")

    expires = None
    if req.expires_at:
        # タイムゾーン情報を除去（DBはnaive datetimeで保存）
        expires = req.expires_at.replace(tzinfo=None)

    api_key = ApiKey(
        name=req.name,
        key_prefix=key_prefix,
        key_hash=key_hash,
        scope=req.scope,
        expires_at=expires,
        created_at=_utcnow(),
    )
    db.add(api_key)
    db.commit()
    db.refresh(api_key)

    return ApiKeyCreateResponse(
        id=api_key.id,
        name=api_key.name,
        key=plain_key,
        key_prefix=api_key.key_prefix,
        scope=api_key.scope,
        expires_at=api_key.expires_at,
        created_at=api_key.created_at,
    )


@router.delete("/{key_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_api_key(
    key_id: int,
    db: Session = Depends(get_session),
    _=Depends(get_current_user),
):
    api_key = db.get(ApiKey, key_id)
    if not api_key:
        raise HTTPException(status_code=404, detail="API key not found")
    db.delete(api_key)
    db.commit()
