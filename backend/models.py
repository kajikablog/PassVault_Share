"""
SQLAlchemy ORM モデル定義。
"""
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Table
from sqlalchemy.orm import relationship

from database import Base


vault_item_tags = Table(
    "vault_item_tags",
    Base.metadata,
    Column("vault_item_id", Integer, ForeignKey("vault_items.id", ondelete="CASCADE"), primary_key=True),
    Column("tag_id", Integer, ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True),
)


class Tag(Base):
    __tablename__ = "tags"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False, unique=True)

    items = relationship("VaultItem", secondary=vault_item_tags, back_populates="tags")


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class VaultItem(Base):
    __tablename__ = "vault_items"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)
    url = Column(String, nullable=True)
    email = Column(String, nullable=True)
    password = Column(String, nullable=True)
    memo = Column(String, nullable=True)
    access_count = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, nullable=False, default=utcnow)
    updated_at = Column(DateTime, nullable=False, default=utcnow, onupdate=utcnow)

    custom_fields = relationship(
        "VaultItemCustomField",
        back_populates="item",
        cascade="all, delete-orphan",
        order_by="VaultItemCustomField.display_order",
    )

    tags = relationship(
        "Tag",
        secondary=vault_item_tags,
        back_populates="items",
        order_by="Tag.name",
    )


class VaultItemCustomField(Base):
    __tablename__ = "vault_item_custom_fields"

    id = Column(Integer, primary_key=True, autoincrement=True)
    item_id = Column(Integer, ForeignKey("vault_items.id", ondelete="CASCADE"), nullable=False)
    field_label = Column(String, nullable=False)
    field_value = Column(String, nullable=True)
    display_order = Column(Integer, nullable=False, default=0)

    item = relationship("VaultItem", back_populates="custom_fields")


class CustomFieldLabelHistory(Base):
    __tablename__ = "custom_field_label_history"

    id = Column(Integer, primary_key=True, autoincrement=True)
    label = Column(String, nullable=False, unique=True)
    use_count = Column(Integer, nullable=False, default=1)


class ApiKey(Base):
    __tablename__ = "api_keys"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)
    key_prefix = Column(String, nullable=False)
    key_hash = Column(String, nullable=False, unique=True)
    scope = Column(String, nullable=False, default="write")
    expires_at = Column(DateTime, nullable=True)
    last_used_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=False, default=utcnow)
