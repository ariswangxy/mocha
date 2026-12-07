"""Agent loop tests against a scripted model: confirmation flow, validation, memory,
and the append-only transcript of Responses API items."""

from datetime import date

from app import config, db, repo
from app.schemas import PetUpdate, TaskCreate

from .conftest import refusal, text, tool


def _assert_append_only(model):
    """Every request must extend the previous one: same instructions, earlier items unchanged."""
    for prev, cur in zip(model.requests, model.requests[1:]):
        if prev["instructions"] != cur["instructions"]:
            continue  # a new session (rotation) starts a new transcript
        assert cur["input"][: len(prev["input"])] == prev["input"]


def _assert_calls_answered(items):
    """Every function_call is answered by a function_call_output (the API rejects the request otherwise)."""
    calls = {i["call_id"] for i in items if i.get("type") == "function_call"}
    outputs = {i["call_id"] for i in items if i.get("type") == "function_call_output"}
    assert calls == outputs


def _outputs(items):
    return [i for i in items if i.get("type") == "function_call_output"]


def test_plain_chat_includes_time_note_and_context(client, model):
    repo.update_pet(PetUpdate(name="Mocha", foster_stage="settling_in"))
    model.add(text("Sleeping next to you is a sign she feels safe."))
    r = client.post("/chat", json={"message": "Why does Mocha sleep next to me?", "timezone": "America/Los_Angeles"})
    assert r.status_code == 200, r.text
    assert [i["kind"] for i in r.json()["items"]] == ["user", "assistant"]
    req = model.requests[0]
    assert "Name: Mocha" in req["instructions"]
    assert "You educate; you don't diagnose." in req["instructions"]  # vet guardrails present
    assert req["input"][0] == {"role": "user", "content": "Why does Mocha sleep next to me?"}
    assert req["input"][1]["role"] == "developer" and "Current local time" in req["input"][1]["content"]
    assert {t["name"] for t in req["tools"]} >= {"create_event", "remember", "list_tasks"}
    assert all(t["type"] == "function" and t["strict"] is False for t in req["tools"])


def test_reasoning_items_are_replayed_verbatim(client, model):
    model.add(text("one"))
    client.post("/chat", json={"message": "first"})
    model.add(text("two"))
    client.post("/chat", json={"message": "second"})
    replayed = model.requests[1]["input"]
    assert {"type": "reasoning", "id": "rs_1", "summary": [], "encrypted_content": "enc1"} in replayed
    _assert_append_only(model)


def test_read_tools_run_and_loop_continues(client, model):
    repo.create_task(TaskCreate(title="Buy litter"))
    model.add(tool("list_tasks", status="open"))
    model.add(text("You still need to buy litter."))
    r = client.post("/chat", json={"message": "What's on my list?"})
    assert r.json()["items"][-1]["text"] == "You still need to buy litter."
    second = model.requests[1]["input"]
    out = second[-1]
    assert out["type"] == "function_call_output" and "Buy litter" in out["output"]
    _assert_calls_answered(second)
    _assert_append_only(model)


def test_write_tool_waits_for_confirmation_then_runs(client, model):
    model.add(text("Here's the reminder:"),
              tool("create_event", title="Medication", start="2026-12-06T20:00", all_day=False,
                   category="medication", recurrence="daily", reminder_minutes=0))
    r = client.post("/chat", json={"message": "My vet said meds every evening at 8 PM. Set up reminders."})
    items = r.json()["items"]
    assert [i["kind"] for i in items] == ["user", "assistant", "proposal"]
    card = items[-1]["data"]
    assert card["status"] == "pending" and card["items"][0]["title"] == "Medication"
    assert "Every day" in card["items"][0]["detail"]
    assert repo.list_occurrences(date(2026, 12, 6), date(2026, 12, 6)) == []

    model.add(text("Done. You'll get a reminder at 8 every evening."))
    r = client.post(f"/chat/actions/{card['action_id']}", json={"approve": True})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["changed"] == ["events"]
    assert body["items"][0]["data"]["status"] == "done"
    assert body["items"][-1]["text"].startswith("Done.")
    out = model.requests[1]["input"][-1]
    assert out["type"] == "function_call_output" and '"title": "Medication"' in out["output"]
    assert len(db.query("SELECT * FROM events")) == 1
    _assert_calls_answered(model.requests[1]["input"])
    _assert_append_only(model)

    # Can't confirm twice.
    assert client.post(f"/chat/actions/{card['action_id']}", json={"approve": True}).status_code == 409


def test_decline_does_not_call_model_and_keeps_transcript_valid(client, model):
    model.add(tool("create_task", title="Buy chicken pâté", due_date="2026-12-07"))
    card = client.post("/chat", json={"message": "Remind me to buy pâté tomorrow"}).json()["items"][-1]["data"]
    r = client.post(f"/chat/actions/{card['action_id']}", json={"approve": False})
    assert r.json()["items"][0]["data"]["status"] == "declined"
    assert len(model.requests) == 1
    assert repo.list_tasks() == []

    model.add(text("Okay."))
    client.post("/chat", json={"message": "thanks"})
    items = model.requests[-1]["input"]
    # ... function_call -> function_call_output (declined) -> user -> developer note
    assert items[-3]["output"].startswith("The user declined")
    assert items[-2] == {"role": "user", "content": "thanks"}
    _assert_calls_answered(items)
    _assert_append_only(model)


def test_replying_instead_of_confirming_dismisses_proposal(client, model):
    model.add(tool("create_task", title="Buy pâté"))
    card = client.post("/chat", json={"message": "add pâté"}).json()["items"][-1]["data"]
    model.add(text("Sure, forgetting that."))
    client.post("/chat", json={"message": "actually never mind"})
    items = model.requests[-1]["input"]
    assert items[-3]["type"] == "function_call_output" and items[-3]["output"].startswith("Not done")
    assert items[-2] == {"role": "user", "content": "actually never mind"}
    _assert_calls_answered(items)
    feed = client.get("/chat/feed").json()
    assert next(i for i in feed if i["kind"] == "proposal")["data"]["status"] == "dismissed"
    assert client.post(f"/chat/actions/{card['action_id']}", json={"approve": True}).status_code == 409
    assert repo.list_tasks() == []


def test_invalid_args_returned_as_error_for_model_to_fix(client, model):
    model.add(tool("create_event", title="Vet", start="Friday 2pm", all_day=False, category="vet", recurrence="none"),
              tool("create_task", _raw="{not json"))
    model.add(tool("create_event", title="Vet", start="2026-12-11T14:00", all_day=False, category="vet",
                   recurrence="none", reminder_minutes=60))
    r = client.post("/chat", json={"message": "Schedule her vet appointment for Friday at 2 PM"})
    errs = _outputs(model.requests[1]["input"])
    assert errs[0]["output"].startswith("Error: invalid arguments") and "start" in errs[0]["output"]
    assert errs[1]["output"] == "Error: arguments were not valid JSON"
    card = r.json()["items"][-1]["data"]
    assert card["items"][0]["detail"] == "Fri, Dec 11 · 2:00 PM · Reminder 1 hour before"


def test_memory_tools_run_without_confirmation(client, model):
    model.add(text("Noted."), tool("remember", content="Dislikes food with water added", category="diet"),
              tool("update_cat_profile", name="Mocha", foster_stage="settling_in"))
    model.add(text("I'll keep that in mind."))
    r = client.post("/chat", json={"message": "She doesn't like her food when I add water."})
    body = r.json()
    assert set(body["changed"]) == {"memories", "pet"}
    notices = [i["text"] for i in body["items"] if i["kind"] == "notice"]
    assert notices[0] == "Remembered: Dislikes food with water added"
    assert notices[1].startswith("Updated Mocha's profile")
    assert repo.get_pet().foster_stage == "settling_in"

    # Own changes don't trigger a snapshot refresh on the next turn...
    model.add(text("ok"))
    client.post("/chat", json={"message": "hi"})
    assert "changed since" not in model.requests[-1]["input"][-1]["content"]
    # ...but edits made in the Profile screen do.
    client.post("/memories", json={"content": "Rescue: indoor only", "category": "instruction"})
    model.add(text("ok"))
    client.post("/chat", json={"message": "hi again"})
    note = model.requests[-1]["input"][-1]["content"]
    assert "changed since" in note and "Rescue: indoor only" in note
    _assert_append_only(model)


def test_mixed_read_and_write_calls_in_one_turn(client, model):
    t = repo.create_task(TaskCreate(title="Buy litter"))
    model.add(tool("list_tasks"), tool("update_task", task_id=t.id, completed=True), tool("delete_task", task_id=999))
    r = client.post("/chat", json={"message": "I bought litter"})
    card = r.json()["items"][-1]["data"]
    assert [i["verb"] for i in card["items"]] == ["Mark done"]  # bad id became an error, not a card
    model.add(text("Checked off."))
    client.post(f"/chat/actions/{card['action_id']}", json={"approve": True})
    outs = _outputs(model.requests[-1]["input"])
    assert len(outs) == 3
    assert outs[2]["output"].startswith("Error:")
    _assert_calls_answered(model.requests[-1]["input"])
    assert repo.get_task(t.id).completed


def test_incomplete_response_never_runs_calls(client, model):
    model.add(tool("create_task", title="Buy"), incomplete=True)
    model.add(text("Sorry, let me try again."))
    r = client.post("/chat", json={"message": "add a task"})
    assert r.status_code == 200
    assert repo.list_tasks() == []
    model.add(text("ok"))
    client.post("/chat", json={"message": "next"})
    _assert_calls_answered(model.requests[-1]["input"])


def test_refusal_is_not_recorded(client, model):
    model.add(refusal("I can't help with that."))
    r = client.post("/chat", json={"message": "something off-limits"})
    assert r.status_code == 503 and "rescue or vet" in r.json()["detail"]
    assert db.query("SELECT * FROM api_items") == []


def test_model_failure_rolls_back_turn(client, model, monkeypatch):
    from app.agent import llm

    def boom(*a, **k):
        raise llm.LLMUnavailable("no key")

    monkeypatch.setattr(llm, "complete", boom)
    r = client.post("/chat", json={"message": "hello"})
    assert r.status_code == 503 and "no key" in r.json()["detail"]
    assert client.get("/chat/feed").json() == []
    assert db.query("SELECT * FROM api_items") == []


def test_missing_api_key_gives_clear_message(client, monkeypatch):
    from app.agent import llm

    monkeypatch.setattr(llm, "_client", None)
    monkeypatch.setenv("OPENAI_API_KEY", "")
    r = client.post("/chat", json={"message": "hello"})
    assert r.status_code == 503 and "OPENAI_API_KEY" in r.json()["detail"]


def test_session_rotation_summarizes(client, model, monkeypatch):
    monkeypatch.setattr(config, "SESSION_MAX_ITEMS", 3)
    model.add(text("one"))
    client.post("/chat", json={"message": "first"})
    model.add(text("two"))
    client.post("/chat", json={"message": "second"})
    assert model.summaries and "Caregiver: first" in model.summaries[0] and "Companion: one" in model.summaries[0]
    instr = model.requests[-1]["instructions"]
    assert "Earlier conversations" in instr and "They talked about the cat." in instr
    assert len(model.requests[-1]["input"]) == 2  # fresh transcript: user + developer note


def test_reset(client, model):
    model.add(text("hi"))
    client.post("/chat", json={"message": "hello"})
    client.post("/memories", json={"content": "Loves feather wand", "category": "preference"})
    assert client.delete("/chat").status_code == 204
    assert client.get("/chat/feed").json() == []
    assert len(client.get("/memories").json()) == 1
