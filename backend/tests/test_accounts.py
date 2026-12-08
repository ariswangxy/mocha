"""Accounts, per-user isolation, rate limits, and deployment details."""

import json
import sqlite3
import time

import pytest

from app import config, db, repo
from app.schemas import TaskCreate

from .conftest import PG_URL, make_client, text, tool


def signup(anon, username="sam", password="another long password", **extra):
    return anon.post("/auth/signup", json={"username": username, "password": password, **extra})


@pytest.fixture
def other(anon):
    """A second account ("sam"), with its own client."""
    token = signup(anon).json()["token"]
    with make_client(token) as c:
        yield c


# ---------------- sign-in ----------------


def test_routes_need_a_token(anon):
    assert anon.get("/health").status_code == 200
    for path in ("/tasks", "/pet", "/memories", "/chat/feed", "/auth/me"):
        assert anon.get(path).status_code == 401, path
    with make_client("not-a-real-token") as bad:
        assert bad.get("/tasks").status_code == 401


def test_signup_login_logout(anon):
    r = signup(anon, username="  Sam ")
    assert r.status_code == 201 and r.json()["username"] == "sam"
    assert signup(anon).status_code == 409  # taken (names are case-insensitive)
    assert signup(anon, username="x").status_code == 422
    assert signup(anon, username="robin", password="short").status_code == 422

    assert anon.post("/auth/login", json={"username": "sam", "password": "wrong password!"}).status_code == 401
    assert anon.post("/auth/login", json={"username": "nobody", "password": "whatever123"}).status_code == 401
    token = anon.post("/auth/login", json={"username": "SAM", "password": "another long password"}).json()["token"]
    with make_client(token) as c:
        assert c.get("/auth/me").json() == {"username": "sam", "demo": False, "expires_at": None}
        assert c.post("/auth/logout").status_code == 204
        assert c.get("/auth/me").status_code == 401


def test_passwords_and_tokens_are_not_stored_in_clear(anon):
    token = signup(anon).json()["token"]
    user = db.query_one("SELECT password_hash FROM users WHERE username = 'sam'")
    assert "another long password" not in user["password_hash"]
    assert not db.query("SELECT * FROM auth_tokens WHERE token_hash = ?", (token,))


def test_invite_code(anon, monkeypatch):
    monkeypatch.setattr(config, "SIGNUP_CODE", "whiskers")
    assert anon.get("/health").json()["signup"] == "invite"
    assert signup(anon).status_code == 403
    assert signup(anon, invite_code="wrong").status_code == 403
    assert signup(anon, invite_code="whiskers").status_code == 201


def test_signup_closed_on_vercel_without_a_code(anon, monkeypatch):
    monkeypatch.setattr(config, "ON_VERCEL", True)
    assert anon.get("/health").json()["signup"] == "closed"
    assert signup(anon).status_code == 403


# ---------------- isolation ----------------


def test_users_cannot_see_or_touch_each_others_data(client, other):
    task = client.post("/tasks", json={"title": "Alex's task"}).json()
    event = client.post("/events", json={"title": "Alex's vet visit", "start": "2026-12-10T10:00"}).json()
    memory = client.post("/memories", json={"content": "Alex's cat hates baths", "category": "preference"}).json()
    client.patch("/pet", json={"name": "Biscuit"})

    assert other.get("/tasks").json() == []
    assert other.get("/events", params={"start": "2026-12-01", "end": "2026-12-31"}).json() == []
    assert other.get("/memories").json() == []
    assert other.get("/pet").json()["name"] == ""

    for method, path, body in [
        ("get", f"/tasks/{task['id']}", None),
        ("patch", f"/tasks/{task['id']}", {"title": "mine now"}),
        ("post", f"/tasks/{task['id']}/complete", None),
        ("delete", f"/tasks/{task['id']}", None),
        ("get", f"/events/{event['id']}", None),
        ("patch", f"/events/{event['id']}", {"title": "mine now"}),
        ("delete", f"/events/{event['id']}", None),
        ("patch", f"/memories/{memory['id']}", {"content": "mine now"}),
        ("delete", f"/memories/{memory['id']}", None),
    ]:
        r = other.request(method, path, json=body)
        assert r.status_code == 404, (method, path, r.status_code)

    assert client.get(f"/tasks/{task['id']}").json()["title"] == "Alex's task"
    assert client.get(f"/events/{event['id']}").json()["title"] == "Alex's vet visit"
    assert client.get("/memories").json()[0]["content"] == "Alex's cat hates baths"


def test_chat_and_agent_tools_are_per_user(client, other, model):
    client.post("/tasks", json={"title": "Buy litter"})
    memory = client.post("/memories", json={"content": "Litter brand: pine pellets", "category": "preference"}).json()
    model.add(tool("create_task", title="Alex's proposal"))
    card = client.post("/chat", json={"message": "add a litter task"}).json()["items"][-1]["data"]

    # The other user's agent sees none of it, and its tools can't reach Alex's rows.
    alex_task = repo.list_tasks()[0]
    model.add(tool("list_tasks", status="all"), tool("forget", memory_id=memory["id"]),
              tool("search_history", query="litter"))
    model.add(text("You have no tasks yet."))
    other.post("/chat", json={"message": "what's on my list?"})
    outputs = [i["output"] for i in model.requests[-1]["input"] if i.get("type") == "function_call_output"]
    assert outputs[0] == "No tasks."
    assert outputs[1].startswith("Error:")
    assert outputs[2] == "No matches."

    assert [f["text"] for f in other.get("/chat/feed").json() if f["kind"] == "user"] == ["what's on my list?"]
    assert other.post(f"/chat/actions/{card['action_id']}", json={"approve": True}).status_code == 409
    assert repo.get_task(alex_task.id).title == "Buy litter"
    assert repo.get_memory(memory["id"]).content == "Litter brand: pine pellets"
    assert [t["title"] for t in client.get("/tasks").json()] == ["Buy litter"]  # proposal still unapproved


def test_reset_only_clears_own_chat(client, other, model):
    model.add(text("Hi Alex"))
    client.post("/chat", json={"message": "hello"})
    model.add(text("Hi Sam"))
    other.post("/chat", json={"message": "hello"})
    assert other.delete("/chat").status_code == 204
    assert other.get("/chat/feed").json() == []
    assert len(client.get("/chat/feed").json()) == 2


# ---------------- limits ----------------


def test_chat_rate_limit(client, model, monkeypatch):
    monkeypatch.setattr(config, "CHAT_PER_10MIN", 2)
    for _ in range(2):
        model.add(text("ok"))
        assert client.post("/chat", json={"message": "hi"}).status_code == 200
    r = client.post("/chat", json={"message": "hi"})
    assert r.status_code == 429 and int(r.headers["Retry-After"]) > 0
    assert len(model.requests) == 2  # the model was never called for the limited request


def test_global_daily_cap(client, other, model, monkeypatch):
    monkeypatch.setattr(config, "GLOBAL_CHAT_PER_DAY", 1)
    model.add(text("ok"))
    assert client.post("/chat", json={"message": "hi"}).status_code == 200
    assert other.post("/chat", json={"message": "hi"}).status_code == 429


def test_login_rate_limit(anon, monkeypatch):
    monkeypatch.setattr(config, "LOGIN_PER_15MIN", 3)
    for _ in range(3):
        assert anon.post("/auth/login", json={"username": "alex", "password": "nope nope"}).status_code == 401
    assert anon.post("/auth/login", json={"username": "alex", "password": "correct horse battery"}).status_code == 429


def test_one_turn_at_a_time(client, account, model):
    with db.tx() as c:
        c.execute("UPDATE users SET turn_lock_until = ? WHERE id = ?", (int(time.time()) + 60, account["id"]))
    r = client.post("/chat", json={"message": "hi"})
    assert r.status_code == 409 and "still working" in r.json()["detail"]
    with db.tx() as c:  # a stale claim (from a crashed turn) doesn't block forever
        c.execute("UPDATE users SET turn_lock_until = ? WHERE id = ?", (int(time.time()) - 1, account["id"]))
    model.add(text("hello"))
    assert client.post("/chat", json={"message": "hi"}).status_code == 200
    assert db.query_one("SELECT turn_lock_until FROM users WHERE id = ?", (account["id"],))["turn_lock_until"] is None


# ---------------- deployment ----------------


def test_api_prefix_is_accepted(client):
    repo.create_task(TaskCreate(title="Weigh her"))
    assert client.get("/api/tasks").json() == client.get("/tasks").json()
    assert client.get("/api/health").json()["ok"] is True


def test_health_reports_missing_database_on_vercel(anon, monkeypatch, tmp_path):
    monkeypatch.setattr(config, "ON_VERCEL", True)
    db.close()
    monkeypatch.setattr(config, "DATABASE_URL", "")
    r = anon.get("/health")
    assert r.status_code == 503 and "DATABASE_URL" in r.json()["detail"]


@pytest.mark.skipif(bool(PG_URL), reason="SQLite-only")
def test_single_user_database_is_set_aside(tmp_path):
    path = tmp_path / "old.db"
    old = sqlite3.connect(path)
    old.execute("CREATE TABLE pet (id INTEGER PRIMARY KEY, name TEXT)")
    old.execute("INSERT INTO pet VALUES (1, 'Mocha')")
    old.commit()
    old.close()
    db.reset_for_tests(path)
    assert (tmp_path / "old.pre-accounts.db").exists()
    assert db.query("SELECT * FROM users") == []
    assert json.dumps([dict(r) for r in db.query("PRAGMA table_info(pet)")]).count("user_id") == 1


def test_cleanup_never_drops_a_window_that_is_still_open(client, monkeypatch):
    """Long windows (the demo allowance) start far in the past; cleanup must go by their end."""
    from app import ratelimit

    monkeypatch.setattr(ratelimit.random, "random", lambda: 0.0)  # clean up on every hit
    ratelimit.hit("long", 2, 10 * 365 * 86400)
    ratelimit.hit("long", 2, 10 * 365 * 86400)
    with pytest.raises(Exception) as e:
        ratelimit.hit("long", 2, 10 * 365 * 86400)
    assert e.value.status_code == 429
