"""
タグ管理 API ルーター。
"""
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from auth import get_current_user_or_api_key, require_write_scope
from database import get_session
from models import Tag, vault_item_tags

router = APIRouter()


class TagResponse(BaseModel):
    id: int
    name: str
    item_count: int


@router.get("", response_model=List[TagResponse])
def list_tags(
    db: Session = Depends(get_session),
    _=Depends(get_current_user_or_api_key),
):
    rows = (
        db.query(Tag, func.count(vault_item_tags.c.vault_item_id).label("item_count"))
        .outerjoin(vault_item_tags, Tag.id == vault_item_tags.c.tag_id)
        .group_by(Tag.id)
        .order_by(Tag.name)
        .all()
    )
    return [TagResponse(id=tag.id, name=tag.name, item_count=count) for tag, count in rows]


@router.delete("/{tag_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tag(
    tag_id: int,
    db: Session = Depends(get_session),
    _=Depends(require_write_scope),
):
    tag = db.get(Tag, tag_id)
    if not tag:
        raise HTTPException(status_code=404, detail="Tag not found")
    db.delete(tag)
    db.commit()
