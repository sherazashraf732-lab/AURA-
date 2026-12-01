from sqlalchemy.orm import Session

from app.services import chat as chat_svc
from tests.conftest import Api, make_user


def _chat(api: Api, **kw: object) -> str:
    r = api.post("/conversations", {"provider": "mock", "model": "aura-mock-1", **kw})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def test_assistant_crud_and_privacy(db: Session) -> None:
    api = make_user(db)
    r = api.post(
        "/assistants",
        {
            "name": "CV Writer",
            "instructions": "Write CVs.",
            "starters": ["Write my CV", " ", "Fix my summary"],
        },
    )
    assert r.status_code == 201
    a = r.json()
    assert a["starters"] == ["Write my CV", "Fix my summary"]
    assert api.patch(f"/assistants/{a['id']}", {"name": "CV Pro"}).json()["name"] == "CV Pro"
    assert [x["id"] for x in api.get("/assistants").json()] == [a["id"]]
    other = make_user(db, "other@example.com")
    assert other.get(f"/assistants/{a['id']}").status_code == 404
    assert other.post("/conversations", {"assistant_id": a["id"]}).status_code == 404
    assert api.delete(f"/assistants/{a['id']}").status_code == 204


def test_assistant_and_project_files_reach_the_model(db: Session, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    api = make_user(db)
    a = api.post("/assistants", {"name": "Pirate", "instructions": "Talk like a pirate."}).json()
    project = api.post("/projects", {"name": "Trip"}).json()
    up = api.c.post(
        "/api/v1/knowledge/sources",
        files={"file": ("plan.txt", b"The flight to Skardu leaves at 7am on Monday.")},
        data={"project_id": project["id"]},
        headers=api._h(),
    )
    assert up.status_code in (200, 201), up.text
    cid = _chat(api, assistant_id=a["id"])
    assert api.get(f"/conversations/{cid}").json()["assistant_id"] == a["id"]
    # Move the chat into the project.
    r = api.patch(f"/conversations/{cid}", {"project_id": project["id"]})
    assert r.json()["project_id"] == project["id"]

    seen: list[str] = []
    real = chat_svc.build_context

    def spy(*args, **kw):  # type: ignore[no-untyped-def]
        msgs = real(*args, **kw)
        seen.append(msgs[0].content)
        return msgs

    monkeypatch.setattr(chat_svc, "build_context", spy)
    api.post(f"/conversations/{cid}/messages", {"content": "When does the Skardu flight leave?"})
    assert seen and "Talk like a pirate." in seen[0] and "7am on Monday" in seen[0]

    # Taking it out of the project removes the project files.
    assert api.patch(f"/conversations/{cid}", {"project_id": None}).json()["project_id"] is None
