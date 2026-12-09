"""The portfolio demo: one-tap throwaway accounts with a sample cat."""

import time
from datetime import date, timedelta

import pytest

from app import config, db

from .conftest import make_client, text


@pytest.fixture
def demo_on(monkeypatch):
    monkeypatch.setattr(config, "DEMO_ENABLED", True)


def start(anon, tz="America/Chicago"):
    return anon.post("/auth/demo", json={"timezone": tz})


def test_demo_is_off_unless_enabled(anon):
    assert anon.get("/health").json()["demo"] is False
    assert start(anon).status_code == 404


def test_demo_account_is_seeded_and_works_without_signup(anon, demo_on, monkeypatch):
    monkeypatch.setattr(config, "ON_VERCEL", True)  # sign-up closed, demo still works
    assert anon.get("/health").json()["demo"] is True
    r = start(anon)
    assert r.status_code == 201 and r.json()["demo"] is True
    with make_client(r.json()["token"]) as c:
        me = c.get("/auth/me").json()
        assert me["demo"] is True and me["expires_at"] > time.time()
        pet = c.get("/pet").json()
        assert pet["name"] == "Mocha" and pet["foster_stage"] == "settling_in"
        assert c.get("/settings").json()["timezone"] == "America/Chicago"
        assert len(c.get("/memories").json()) == 4
        tasks = c.get("/tasks").json()
        assert len([t for t in tasks if not t["completed"]]) == 3 and any(t["completed"] for t in tasks)
        feed = c.get("/chat/feed").json()
        assert len(feed) == 1 and feed[0]["kind"] == "assistant" and "Meet your sample foster kitten, also called Mocha" in feed[0]["text"]
        start_day = date.fromisoformat(pet["arrival_date"])
        events = c.get("/events", params={"start": str(start_day), "end": str(start_day + timedelta(days=30))}).json()
        assert {"Vet check-up", "Weekly update to the rescue", "Quiet play session"} <= {e["title"] for e in events}


def test_each_visitor_gets_their_own_demo(anon, demo_on, model):
    a, b = start(anon).json(), start(anon).json()
    assert a["username"] != b["username"]
    with make_client(a["token"]) as ca, make_client(b["token"]) as cb:
        model.add(text("Hiding is normal."))
        ca.post("/chat", json={"message": "Is hiding normal?"})
        ca.post("/tasks", json={"title": "Only for A"})
        assert len(cb.get("/chat/feed").json()) == 1  # just the welcome
        assert "Only for A" not in [t["title"] for t in cb.get("/tasks").json()]


def test_demo_chat_allowance(anon, demo_on, model, monkeypatch):
    monkeypatch.setattr(config, "DEMO_CHAT_LIMIT", 2)
    with make_client(start(anon).json()["token"]) as c:
        for _ in range(2):
            model.add(text("ok"))
            assert c.post("/chat", json={"message": "hi"}).status_code == 200
        r = c.post("/chat", json={"message": "hi"})
        assert r.status_code == 429 and "end of the demo" in r.json()["detail"]


def test_demo_accounts_expire_and_are_cleaned_up(anon, demo_on):
    old = start(anon).json()
    with db.tx() as c:
        c.execute("UPDATE users SET expires_at = ? WHERE username = ?", (int(time.time()) - 1, old["username"]))
    with make_client(old["token"]) as c:
        assert c.get("/tasks").status_code == 401  # expired token stops working at once
    start(anon)  # starting another demo sweeps expired ones, data included
    assert db.query_one("SELECT id FROM users WHERE username = ?", (old["username"],)) is None
    assert db.query("SELECT t.id FROM tasks t LEFT JOIN users u ON u.id = t.user_id WHERE u.id IS NULL") == []


def test_demo_creation_is_rate_limited(anon, demo_on, monkeypatch):
    monkeypatch.setattr(config, "DEMO_PER_HOUR", 2)
    assert start(anon).status_code == 201
    assert start(anon).status_code == 201
    assert start(anon).status_code == 429


def test_demo_accounts_cannot_sign_in_with_a_password(anon, demo_on):
    name = start(anon).json()["username"]
    assert anon.post("/auth/login", json={"username": name, "password": ""}).status_code == 401
