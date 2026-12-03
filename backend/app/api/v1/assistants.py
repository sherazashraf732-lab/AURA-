"""Custom assistants (like custom GPTs): saved instructions a chat can be started with."""

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from app.api.deps import CurrentUser, DbSession
from app.core.errors import AppError
from app.models.chat import Assistant

router = APIRouter(prefix="/assistants", tags=["assistants"])

MAX_ASSISTANTS = 50


class AssistantIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    emoji: str = Field(default="✨", max_length=8)
    description: str = Field(default="", max_length=300)
    instructions: str = Field(default="", max_length=8000)
    starters: list[str] = Field(default_factory=list, max_length=6)


class AssistantPatch(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    emoji: str | None = Field(default=None, max_length=8)
    description: str | None = Field(default=None, max_length=300)
    instructions: str | None = Field(default=None, max_length=8000)
    starters: list[str] | None = Field(default=None, max_length=6)


class AssistantOut(BaseModel):
    id: UUID
    name: str
    emoji: str
    description: str
    instructions: str
    starters: list[str]
    updated_at: datetime


def _clean_starters(items: list[str]) -> list[str]:
    return [s.strip()[:300] for s in items if s.strip()][:6]


def get_assistant(db: DbSession, user: CurrentUser, assistant_id: UUID) -> Assistant:
    a = db.get(Assistant, assistant_id)
    if a is None or a.owner_id != user.id:
        raise AppError("not_found", "Assistant not found.", 404)
    return a


def _out(a: Assistant) -> AssistantOut:
    return AssistantOut.model_validate(a, from_attributes=True)


@router.get("")
def list_assistants(user: CurrentUser, db: DbSession) -> list[AssistantOut]:
    rows = db.scalars(
        select(Assistant).where(Assistant.owner_id == user.id).order_by(Assistant.updated_at.desc())
    )
    return [_out(a) for a in rows]


@router.post("", status_code=201)
def create_assistant(body: AssistantIn, user: CurrentUser, db: DbSession) -> AssistantOut:
    count = db.scalar(select(func.count(Assistant.id)).where(Assistant.owner_id == user.id))
    if (count or 0) >= MAX_ASSISTANTS:
        raise AppError("too_many", f"You can keep up to {MAX_ASSISTANTS} assistants.", 422)
    a = Assistant(
        owner_id=user.id,
        name=body.name.strip(),
        emoji=body.emoji.strip() or "✨",
        description=body.description.strip(),
        instructions=body.instructions.strip(),
        starters=_clean_starters(body.starters),
    )
    db.add(a)
    db.flush()
    return _out(a)


@router.get("/{assistant_id}")
def read_assistant(assistant_id: UUID, user: CurrentUser, db: DbSession) -> AssistantOut:
    return _out(get_assistant(db, user, assistant_id))


@router.patch("/{assistant_id}")
def update_assistant(
    assistant_id: UUID, body: AssistantPatch, user: CurrentUser, db: DbSession
) -> AssistantOut:
    a = get_assistant(db, user, assistant_id)
    for field in ("name", "emoji", "description", "instructions"):
        value = getattr(body, field)
        if value is not None:
            setattr(a, field, value.strip())
    if body.starters is not None:
        a.starters = _clean_starters(body.starters)
    db.flush()
    return _out(a)


@router.delete("/{assistant_id}", status_code=204)
def delete_assistant(assistant_id: UUID, user: CurrentUser, db: DbSession) -> None:
    db.delete(get_assistant(db, user, assistant_id))
