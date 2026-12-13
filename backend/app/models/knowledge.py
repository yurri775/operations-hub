import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import (
    JSON,
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class KnowledgeVisibility(StrEnum):
    ORGANIZATION = "ORGANIZATION"
    MANAGEMENT = "MANAGEMENT"


class KnowledgeDocument(IdMixin, TimestampMixin, Base):
    __tablename__ = "knowledge_documents"
    __table_args__ = (
        UniqueConstraint("organization_id", "demo_code"),
        CheckConstraint("visibility IN ('ORGANIZATION', 'MANAGEMENT')", name="ck_knowledge_visibility"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(200))
    visibility: Mapped[KnowledgeVisibility] = mapped_column(
        Enum(KnowledgeVisibility, native_enum=False, length=20)
    )
    pages: Mapped[list[str]] = mapped_column(JSON)
    uploaded_by_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    demo_code: Mapped[str | None] = mapped_column(String(40))


class KnowledgeSearch(IdMixin, Base):
    __tablename__ = "knowledge_searches"
    __table_args__ = (
        Index("ix_knowledge_searches_org_created", "organization_id", "created_at"),
        CheckConstraint("duration_ms >= 0", name="ck_knowledge_search_duration"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"))
    team_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("teams.id", ondelete="SET NULL"))
    category_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("categories.id", ondelete="SET NULL"))
    answered: Mapped[bool]
    duration_ms: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
