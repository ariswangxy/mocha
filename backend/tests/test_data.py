from datetime import date

from app import recurrence, repo
from app.schemas import EventCreate, TaskCreate


def test_monthly_recurrence_clamps_without_drift():
    occ = list(recurrence.occurrences("2026-01-31T09:00", None, "monthly", None, date(2026, 1, 1), date(2026, 4, 30)))
    assert [s for s, _ in occ] == ["2026-01-31T09:00", "2026-02-28T09:00", "2026-03-31T09:00", "2026-04-30T09:00"]


def test_daily_recurrence_respects_until_and_range():
    occ = list(recurrence.occurrences("2026-12-01T20:00", "2026-12-01T20:15", "daily", "2026-12-05", date(2026, 12, 3), date(2026, 12, 31)))
    assert [s for s, _ in occ] == ["2026-12-03T20:00", "2026-12-04T20:00", "2026-12-05T20:00"]
    assert occ[0][1] == "2026-12-03T20:15"


def test_weekly_far_past_start_jumps_forward():
    occ = list(recurrence.occurrences("2020-01-06T10:00", None, "weekly", None, date(2026, 12, 1), date(2026, 12, 14)))
    assert [s for s, _ in occ] == ["2026-12-07T10:00", "2026-12-14T10:00"]


def test_events_api_roundtrip(client):
    r = client.post("/events", json={"title": "Medication", "start": "2026-12-06T20:00", "category": "medication",
                                     "recurrence": "daily", "reminder_minutes": 0})
    assert r.status_code == 201, r.text
    ev = r.json()
    occ = client.get("/events", params={"start": "2026-12-06", "end": "2026-12-08"}).json()
    assert [o["occurrence_start"] for o in occ] == ["2026-12-06T20:00", "2026-12-07T20:00", "2026-12-08T20:00"]
    r = client.patch(f"/events/{ev['id']}", json={"recurrence_until": "2026-12-07"})
    assert r.status_code == 200
    occ = client.get("/events", params={"start": "2026-12-06", "end": "2026-12-08"}).json()
    assert len(occ) == 2
    assert client.delete(f"/events/{ev['id']}").status_code == 204
    assert client.get(f"/events/{ev['id']}").status_code == 404


def test_event_validation(client):
    r = client.post("/events", json={"title": "x", "start": "2026-12-06T20:00", "end": "2026-12-06T19:00"})
    assert r.status_code == 422
    r = client.post("/events", json={"title": "x", "start": "tomorrow"})
    assert r.status_code == 422
    ev = repo.create_event(EventCreate(title="x", start="2026-12-06T20:00"))
    r = client.patch(f"/events/{ev.id}", json={"end": "2026-12-06T10:00"})
    assert r.status_code == 422


def test_recurring_task_rolls_forward(client):
    t = repo.create_task(TaskCreate(title="Weigh her", due_date="2026-12-06", recurrence="weekly"))
    done = client.post(f"/tasks/{t.id}/complete").json()
    assert done["completed"] and done["recurrence"] == "none"
    open_tasks = [x for x in client.get("/tasks").json() if not x["completed"]]
    assert len(open_tasks) == 1
    assert open_tasks[0]["title"] == "Weigh her" and open_tasks[0]["recurrence"] == "weekly"
    assert open_tasks[0]["due_date"] > "2026-12-06"


def test_task_rules(client):
    assert client.post("/tasks", json={"title": "x", "due_time": "09:00"}).status_code == 422
    assert client.post("/tasks", json={"title": "x", "recurrence": "daily"}).status_code == 422
    t = client.post("/tasks", json={"title": "Buy pâté", "due_date": "2026-12-07"}).json()
    r = client.patch(f"/tasks/{t['id']}", json={"completed": True})
    assert r.json()["completed"] is True
    r = client.patch(f"/tasks/{t['id']}", json={"completed": False})
    assert r.json()["completed"] is False


def test_pet_and_memories(client):
    r = client.patch("/pet", json={"name": "Mocha", "foster_stage": "settling_in", "arrival_date": "2026-12-01"})
    assert r.json()["name"] == "Mocha"
    assert client.patch("/pet", json={"foster_stage": "dog_mode"}).status_code == 422
    m = client.post("/memories", json={"content": "Vet: no free-feeding", "category": "instruction"}).json()
    assert m["source"] == "user"
    assert client.get("/memories").json()[0]["id"] == m["id"]
    assert client.delete(f"/memories/{m['id']}").status_code == 204
