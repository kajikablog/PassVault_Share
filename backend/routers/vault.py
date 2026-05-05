"""
Vault アイテム CRUD + サジェスション API ルーター。
"""
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, field_validator
from sqlalchemy import func
from sqlalchemy.orm import Session, subqueryload

from auth import get_current_user_or_api_key, require_write_scope
from database import get_session
from models import CustomFieldLabelHistory, Tag, VaultItem, VaultItemCustomField

router = APIRouter()


# ──────────────────────────────────────────────
# Schemas
# ──────────────────────────────────────────────

class CustomFieldIn(BaseModel):
    field_label: str
    field_value: Optional[str] = None
    display_order: int = 0


class CustomFieldOut(BaseModel):
    id: int
    field_label: str
    field_value: Optional[str]
    display_order: int

    model_config = {"from_attributes": True}


class VaultItemCreate(BaseModel):
    name: str
    url: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = None
    memo: Optional[str] = None
    tags: List[str] = []
    custom_fields: List[CustomFieldIn] = []


class VaultItemUpdate(BaseModel):
    name: str
    url: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = None
    memo: Optional[str] = None
    tags: List[str] = []
    custom_fields: List[CustomFieldIn] = []


class VaultItemListResponse(BaseModel):
    id: int
    name: str
    url: Optional[str]
    email: Optional[str]
    memo: Optional[str]
    tags: List[str] = []
    access_count: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

    @field_validator("tags", mode="before")
    @classmethod
    def extract_tag_names(cls, v):
        if v and hasattr(v[0], "name"):
            return [tag.name for tag in v]
        return v


class VaultItemDetailResponse(BaseModel):
    id: int
    name: str
    url: Optional[str]
    email: Optional[str]
    password: Optional[str]
    memo: Optional[str]
    tags: List[str] = []
    access_count: int
    custom_fields: List[CustomFieldOut]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

    @field_validator("tags", mode="before")
    @classmethod
    def extract_tag_names(cls, v):
        if v and hasattr(v[0], "name"):
            return [tag.name for tag in v]
        return v


# ──────────────────────────────────────────────
# CRUD Endpoints
# ──────────────────────────────────────────────

@router.get("/items", response_model=List[VaultItemListResponse])
def list_items(
    q: Optional[str] = Query(default=None),
    sort: str = Query(default="access"),
    tag: Optional[str] = Query(default=None),
    db: Session = Depends(get_session),
    _=Depends(get_current_user_or_api_key),
):
    query = db.query(VaultItem).options(subqueryload(VaultItem.tags))
    if q:
        like = f"%{q}%"
        query = query.filter(
            VaultItem.name.ilike(like) | VaultItem.url.ilike(like)
        )
    if tag:
        normalized = tag.strip().lower()
        query = query.filter(VaultItem.tags.any(Tag.name == normalized))
    if sort == "name_asc":
        query = query.order_by(func.lower(VaultItem.name).asc())
    elif sort == "name_desc":
        query = query.order_by(func.lower(VaultItem.name).desc())
    else:  # access
        query = query.order_by(VaultItem.access_count.desc(), VaultItem.name.asc())
    return query.all()


@router.post("/items", response_model=VaultItemDetailResponse, status_code=status.HTTP_201_CREATED)
def create_item(
    req: VaultItemCreate,
    db: Session = Depends(get_session),
    _=Depends(require_write_scope),
):
    item = VaultItem(
        name=req.name,
        url=req.url,
        email=req.email,
        password=req.password,
        memo=req.memo,
    )
    db.add(item)
    db.flush()
    _save_tags(db, item, req.tags)
    _save_custom_fields(db, item, req.custom_fields)
    db.commit()
    db.refresh(item)
    return item


@router.get("/items/{item_id}", response_model=VaultItemDetailResponse)
def get_item(
    item_id: int,
    db: Session = Depends(get_session),
    _=Depends(get_current_user_or_api_key),
):
    item = db.query(VaultItem).options(subqueryload(VaultItem.tags)).filter(VaultItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return item


@router.put("/items/{item_id}", response_model=VaultItemDetailResponse)
def update_item(
    item_id: int,
    req: VaultItemUpdate,
    db: Session = Depends(get_session),
    _=Depends(require_write_scope),
):
    item = db.get(VaultItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    item.name = req.name
    item.url = req.url
    item.email = req.email
    item.password = req.password
    item.memo = req.memo
    item.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)

    _save_tags(db, item, req.tags)

    # カスタムフィールドを全置換
    for cf in list(item.custom_fields):
        db.delete(cf)
    db.flush()
    _save_custom_fields(db, item, req.custom_fields)
    db.commit()
    _cleanup_orphan_tags(db)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(
    item_id: int,
    db: Session = Depends(get_session),
    _=Depends(require_write_scope),
):
    item = db.get(VaultItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    db.delete(item)
    db.commit()
    _cleanup_orphan_tags(db)
    db.commit()


@router.put("/items/{item_id}/access", status_code=status.HTTP_204_NO_CONTENT)
def increment_access(
    item_id: int,
    db: Session = Depends(get_session),
    _=Depends(get_current_user_or_api_key),
):
    item = db.get(VaultItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    item.access_count += 1
    db.commit()


# ──────────────────────────────────────────────
# Suggestion Endpoints
# ──────────────────────────────────────────────

@router.get("/suggestions/field-labels", response_model=List[str])
def suggest_field_labels(
    db: Session = Depends(get_session),
    _=Depends(get_current_user_or_api_key),
):
    rows = db.query(CustomFieldLabelHistory).order_by(
        CustomFieldLabelHistory.use_count.desc()
    ).all()
    return [r.label for r in rows]


@router.get("/suggestions/emails", response_model=List[str])
def suggest_emails(
    q: Optional[str] = Query(default=None),
    db: Session = Depends(get_session),
    _=Depends(get_current_user_or_api_key),
):
    query = db.query(VaultItem.email).filter(VaultItem.email.isnot(None))
    if q:
        query = query.filter(VaultItem.email.ilike(f"{q}%"))
    rows = query.distinct().limit(20).all()
    return [r[0] for r in rows if r[0]]


@router.get("/suggestions/passwords", response_model=List[str])
def suggest_passwords(
    q: Optional[str] = Query(default=None),
    db: Session = Depends(get_session),
    _=Depends(get_current_user_or_api_key),
):
    query = db.query(VaultItem.password).filter(VaultItem.password.isnot(None))
    if q:
        query = query.filter(VaultItem.password.ilike(f"{q}%"))
    rows = query.distinct().limit(20).all()
    return [r[0] for r in rows if r[0]]


@router.get("/suggestions/custom-values", response_model=List[str])
def suggest_custom_values(
    label: str = Query(...),
    q: Optional[str] = Query(default=None),
    db: Session = Depends(get_session),
    _=Depends(get_current_user_or_api_key),
):
    query = db.query(VaultItemCustomField.field_value).filter(
        VaultItemCustomField.field_label == label,
        VaultItemCustomField.field_value.isnot(None),
    )
    if q:
        query = query.filter(VaultItemCustomField.field_value.ilike(f"{q}%"))
    rows = query.distinct().limit(20).all()
    return [r[0] for r in rows if r[0]]


# ──────────────────────────────────────────────
# Helper
# ──────────────────────────────────────────────

def _save_custom_fields(
    db: Session, item: VaultItem, fields: List[CustomFieldIn]
) -> None:
    for cf in fields:
        db.add(VaultItemCustomField(
            item_id=item.id,
            field_label=cf.field_label,
            field_value=cf.field_value,
            display_order=cf.display_order,
        ))
        # ラベル履歴を upsert
        history = db.query(CustomFieldLabelHistory).filter_by(label=cf.field_label).first()
        if history:
            history.use_count += 1
        else:
            db.add(CustomFieldLabelHistory(label=cf.field_label, use_count=1))


def _save_tags(db: Session, item: VaultItem, tag_names: List[str]) -> None:
    """タグ名リストを正規化し、アイテムに紐付ける。既存の紐付けは全置換。"""
    normalized = list({name.strip().lower() for name in tag_names if name.strip()})
    tags = []
    for name in normalized:
        tag = db.query(Tag).filter(Tag.name == name).first()
        if not tag:
            tag = Tag(name=name)
            db.add(tag)
        tags.append(tag)
    item.tags = tags


def _cleanup_orphan_tags(db: Session) -> None:
    """どのアイテムにも紐付いていないタグを削除する。"""
    orphans = db.query(Tag).filter(~Tag.items.any()).all()
    for tag in orphans:
        db.delete(tag)
