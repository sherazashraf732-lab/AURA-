from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.chat import Message
from app.modules import providers
from tests.conftest import Api


def test_guest_chat_streams_and_stores_nothing(api: Api, db: Session, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    monkeypatch.setattr(providers.AutoProvider, "candidates", lambda self, t: ["mock"])
    r = api.post("/guest/chat", {"messages": [{"role": "user", "content": "Salam, kya haal hai?"}]})
    assert r.status_code == 200 and "event: done" in r.text and "event: delta" in r.text
    assert db.scalar(select(func.count()).select_from(Message)) == 0


def test_guest_chat_validates_and_rate_limits(api: Api, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    monkeypatch.setattr(providers.AutoProvider, "candidates", lambda self, t: ["mock"])
    assert (
        api.post(
            "/guest/chat",
            {
                "messages": [{"role": "user", "content": "hi"}],
                "provider": "mock",
                "model": "aura-mock-1",
            },
        ).status_code
        == 400
    )
    bad = api.post("/guest/chat", {"messages": [{"role": "assistant", "content": "hi"}]})
    assert bad.status_code == 422
    codes = [
        api.post("/guest/chat", {"messages": [{"role": "user", "content": "hi"}]}).status_code
        for _ in range(21)
    ]
    assert codes[-1] == 429


def test_chat_file_builds_xlsx_for_guests(api: Api) -> None:
    body = {
        "format": "xlsx",
        "content": {
            "title": "Budget",
            "sections": [{"table": {"columns": ["Item", "Cost"], "rows": [["Rent", "1200"]]}}],
        },
    }
    r = api.post("/documents/chat-file", body)
    assert r.status_code == 200 and r.content[:2] == b"PK"


def test_serper_used_when_only_serper_key(monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from pydantic import SecretStr

    from app.modules import web

    s = web.get_settings()
    monkeypatch.setattr(s, "tavily_api_key", None)
    monkeypatch.setattr(s, "serper_api_key", SecretStr("k"))
    assert web.default_search().id == "serper"
    monkeypatch.setattr(
        web,
        "_post",
        lambda *a: {"organic": [{"title": "T", "link": "https://x.org", "snippet": "s"}]},
    )
    assert web.default_search().search("q")[0].url == "https://x.org"


def test_images_empty_without_key(api: Api) -> None:
    assert api.get("/media/images?q=lahore").json() == []


def test_new_chat_can_recall_earlier_chats(db: Session) -> None:
    from app.models.chat import Conversation
    from app.models.identity import User
    from app.services.chat import _recent_chats_block
    from tests.conftest import make_user

    api = make_user(db, "recall@example.com")
    a = api.post("/conversations", {"provider": "mock", "model": "aura-mock-1"}).json()
    api.post(f"/conversations/{a['id']}/messages", {"content": "I want to buy a Pixel phone"})
    b = api.post("/conversations", {"provider": "mock", "model": "aura-mock-1"}).json()
    db.expire_all()
    user = db.scalar(select(User).where(User.email == "recall@example.com"))
    block = _recent_chats_block(db, user, db.get(Conversation, b["id"]))  # type: ignore[arg-type]
    assert "Pixel phone" in block
