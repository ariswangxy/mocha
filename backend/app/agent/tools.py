"""The agent's tools: JSON schemas for the model, Pydantic validation, and executors.

Three kinds of tool:
- READ: runs immediately, never changes anything.
- AUTO: memory/profile writes. Runs immediately; the user sees a small notice and can undo it in Profile.
- CONFIRM: calendar/task changes. Held as a proposal until the user taps Confirm.
"""

import json
from datetime import date, datetime
from typing import Annotated, Any, Callable, Literal, Optional

from pydantic import BaseModel, Field, ValidationError

from .. import db, repo
from ..schemas import (
    DateStr,
    EventCreate,
    EventUpdate,
    MemoryCategory,
    MemoryCreate,
    MemoryUpdate,
    PetUpdate,
    Strict,
    TaskCreate,
    TaskUpdate,
)
from .prompts import STAGE_LABELS

# ---------------- argument models ----------------


class ListEventsArgs(Strict):
    start_date: DateStr
    end_date: DateStr


class ListTasksArgs(Strict):
    status: Literal["open", "completed", "all"] = "open"


class SearchArgs(Strict):
    query: Annotated[str, Field(min_length=2, max_length=200)]


class RememberArgs(MemoryCreate):
    replaces_memory_id: Optional[int] = None


class ForgetArgs(Strict):
    memory_id: int


class EventIdArgs(Strict):
    event_id: int


class UpdateEventArgs(EventUpdate):
    event_id: int


class TaskIdArgs(Strict):
    task_id: int


class UpdateTaskArgs(TaskUpdate):
    task_id: int


# ---------------- JSON schemas shown to the model ----------------

_DT = "Local wall-clock date-time, YYYY-MM-DDTHH:MM (24-hour)."
_EVENT_PROPS = {
    "title": {"type": "string", "description": "Short title, e.g. 'Vet check-up' or 'Antibiotic (Clavamox)'."},
    "start": {"type": "string", "description": _DT + " For all-day events use T00:00."},
    "end": {"type": ["string", "null"], "description": _DT + " Optional."},
    "all_day": {"type": "boolean"},
    "category": {"type": "string", "enum": ["vet", "medication", "care", "foster", "other"],
                 "description": "foster = rescue check-ins, adoption events, meet-and-greets."},
    "recurrence": {"type": "string", "enum": ["none", "daily", "weekly", "monthly"]},
    "recurrence_until": {"type": ["string", "null"], "description": "Last date of a repeating event, YYYY-MM-DD, inclusive. Null = no end."},
    "reminder_minutes": {"type": ["integer", "null"], "description": "Notify this many minutes before start (0 = at the time). Null = no notification."},
    "notes": {"type": "string", "description": "Details, e.g. the vet's exact instructions."},
}
_TASK_PROPS = {
    "title": {"type": "string", "description": "Short to-do, e.g. 'Buy chicken pâté'."},
    "notes": {"type": "string"},
    "due_date": {"type": ["string", "null"], "description": "YYYY-MM-DD. Null = no date."},
    "due_time": {"type": ["string", "null"], "description": "HH:MM (24-hour). Only set when a specific time matters; it triggers a notification."},
    "recurrence": {"type": "string", "enum": ["none", "daily", "weekly", "monthly"], "description": "Repeating tasks need a due_date."},
}
_PET_PROPS = {
    "name": {"type": "string"},
    "foster_stage": {"type": "string", "enum": list(STAGE_LABELS)},
    "arrival_date": {"type": ["string", "null"], "description": "YYYY-MM-DD the cat arrived or will arrive."},
    "age": {"type": "string", "description": "Free text, e.g. 'about 4 months' or '3 years'."},
    "sex": {"type": "string"},
    "coat": {"type": "string", "description": "Coat or breed, e.g. 'brown tabby, short hair'."},
    "weight": {"type": "string", "description": "With unit, e.g. '2.1 kg'."},
    "foster_org": {"type": "string", "description": "Rescue or shelter name."},
    "org_contact": {"type": "string", "description": "Foster coordinator / emergency contact."},
    "vet": {"type": "string", "description": "Vet clinic name and phone."},
    "notes": {"type": "string"},
}


def _obj(props: dict, required: list[str]) -> dict:
    return {"type": "object", "properties": props, "required": required, "additionalProperties": False}


_SPECS: list[dict] = [
    {
        "name": "list_events",
        "description": "List calendar events (recurring events expanded) between two dates, inclusive. Use to answer schedule questions and to find an event's id before changing it.",
        "input_schema": _obj({"start_date": {"type": "string", "description": "YYYY-MM-DD"},
                              "end_date": {"type": "string", "description": "YYYY-MM-DD, at most 92 days after start_date"}},
                             ["start_date", "end_date"]),
    },
    {
        "name": "list_tasks",
        "description": "List tasks. Use to answer 'what do I need to do' and to find a task's id before changing it.",
        "input_schema": _obj({"status": {"type": "string", "enum": ["open", "completed", "all"]}}, []),
    },
    {
        "name": "search_history",
        "description": "Keyword search over everything said in past conversations and over saved memories. Use when the user refers to something earlier that isn't in your memory or summaries.",
        "input_schema": _obj({"query": {"type": "string", "description": "A few distinctive keywords."}}, ["query"]),
    },
    {
        "name": "remember",
        "description": "Save a durable fact about the cat or their care to long-term memory. Rescue or vet instructions use category 'instruction' and start with the source ('Vet: ...'). Runs immediately; no confirmation needed.",
        "input_schema": _obj({
            "content": {"type": "string", "description": "One self-contained fact, written so it makes sense months from now."},
            "category": {"type": "string", "enum": ["instruction", "health", "diet", "behavior", "preference", "routine", "other"]},
            "replaces_memory_id": {"type": ["integer", "null"], "description": "Id of an existing memory this updates (it is replaced)."},
        }, ["content", "category"]),
    },
    {
        "name": "forget",
        "description": "Delete a memory that is wrong or no longer true.",
        "input_schema": _obj({"memory_id": {"type": "integer"}}, ["memory_id"]),
    },
    {
        "name": "update_cat_profile",
        "description": "Update the foster cat's profile (only the fields given change). Use as you learn the basics and when the foster stage moves on. Runs immediately.",
        "input_schema": _obj(_PET_PROPS, []),
    },
    {
        "name": "create_event",
        "description": "Propose a calendar event. The user sees it and must confirm before it is created.",
        "input_schema": _obj(_EVENT_PROPS, ["title", "start", "all_day", "category", "recurrence"]),
    },
    {
        "name": "update_event",
        "description": "Propose changes to an event (whole series, if repeating). Only given fields change. Needs confirmation.",
        "input_schema": _obj({"event_id": {"type": "integer"}, **_EVENT_PROPS}, ["event_id"]),
    },
    {
        "name": "delete_event",
        "description": "Propose deleting an event (the whole series, if repeating). Needs confirmation.",
        "input_schema": _obj({"event_id": {"type": "integer"}}, ["event_id"]),
    },
    {
        "name": "create_task",
        "description": "Propose a task. The user must confirm before it is created.",
        "input_schema": _obj(_TASK_PROPS, ["title"]),
    },
    {
        "name": "update_task",
        "description": "Propose changes to a task, including marking it done (completed: true) or not done. Only given fields change. Needs confirmation.",
        "input_schema": _obj({"task_id": {"type": "integer"}, **_TASK_PROPS, "completed": {"type": "boolean"}}, ["task_id"]),
    },
    {
        "name": "delete_task",
        "description": "Propose deleting a task. Needs confirmation.",
        "input_schema": _obj({"task_id": {"type": "integer"}}, ["task_id"]),
    },
]

# Responses API function tools. Strict mode is off because several parameters are optional
# (strict mode requires every property to be listed as required); every call is validated
# with Pydantic before it runs instead, and invalid arguments go back to the model as an error.
TOOL_DEFS: list[dict] = [
    {"type": "function", "name": t["name"], "description": t["description"],
     "parameters": t["input_schema"], "strict": False}
    for t in _SPECS
]

# ---------------- formatting helpers ----------------


def _fmt_date(d: str) -> str:
    return date.fromisoformat(d).strftime("%a, %b %-d")


def _fmt_time(t: str) -> str:
    return datetime.strptime(t, "%H:%M").strftime("%-I:%M %p")


def _when_event(start: str, all_day: bool, recurrence: str, until: Optional[str]) -> str:
    d, t = start[:10], start[11:16]
    rep = {
        "daily": "Every day",
        "weekly": f"Every {date.fromisoformat(d).strftime('%A')}",
        "monthly": f"Monthly on the {date.fromisoformat(d).day}{_ordinal(date.fromisoformat(d).day)}",
    }.get(recurrence)
    time_part = "All day" if all_day else _fmt_time(t)
    if rep:
        s = f"{rep} · {time_part} · from {_fmt_date(d)}"
        return s + (f" until {_fmt_date(until)}" if until else "")
    return f"{_fmt_date(d)} · {time_part}"


def _ordinal(n: int) -> str:
    return "th" if 11 <= n % 100 <= 13 else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")


def _when_task(due_date: Optional[str], due_time: Optional[str], recurrence: str) -> str:
    if not due_date:
        return "No date"
    s = _fmt_date(due_date) + (f" · {_fmt_time(due_time)}" if due_time else "")
    if recurrence != "none":
        s += f" · repeats {recurrence}"
    return s


_REMINDER = {0: "Reminder at the time", 15: "Reminder 15 min before", 60: "Reminder 1 hour before", 1440: "Reminder 1 day before"}


def _reminder(m: Optional[int]) -> Optional[str]:
    if m is None:
        return None
    return _REMINDER.get(m, f"Reminder {m} min before")


def _json(obj: Any) -> str:
    if isinstance(obj, BaseModel):
        obj = obj.model_dump()
    elif isinstance(obj, list):
        obj = [o.model_dump() if isinstance(o, BaseModel) else o for o in obj]
    return json.dumps(obj, ensure_ascii=False)


# ---------------- tool implementations ----------------


class ToolError(Exception):
    """An error message meant for the model (returned as an is_error tool_result)."""


def _list_events(a: ListEventsArgs) -> str:
    s, e = date.fromisoformat(a.start_date), date.fromisoformat(a.end_date)
    if e < s:
        raise ToolError("end_date is before start_date")
    if (e - s).days > 92:
        raise ToolError("range too long; use at most 92 days")
    occ = repo.list_occurrences(s, e)
    slim = [
        {"event_id": o.id, "title": o.title, "start": o.occurrence_start, "end": o.occurrence_end,
         "all_day": o.all_day, "category": o.category, "recurrence": o.recurrence,
         "recurrence_until": o.recurrence_until, "reminder_minutes": o.reminder_minutes, "notes": o.notes}
        for o in occ
    ]
    return _json(slim) if slim else "No events in that range."


def _list_tasks(a: ListTasksArgs) -> str:
    tasks = repo.list_tasks(a.status)
    if a.status != "open":
        tasks = tasks[:100]
    slim = [{"task_id": t.id, **t.model_dump(exclude={"id", "created_at", "updated_at"})} for t in tasks]
    return _json(slim) if slim else "No tasks."


def _search_history(a: SearchArgs) -> str:
    words = [w for w in a.query.lower().split() if len(w) > 2][:6] or [a.query.lower()]
    like = " OR ".join(["lower(text) LIKE ?"] * len(words))
    params = tuple(f"%{w}%" for w in words)
    feed = db.query(
        f"SELECT kind, text, created_at FROM feed WHERE user_id = ? AND kind IN ('user','assistant') AND ({like}) "
        "ORDER BY id DESC LIMIT 12",
        (db.uid(), *params),
    )
    mem_like = like.replace("text", "content")
    mems = db.query(f"SELECT id, content FROM memories WHERE user_id = ? AND ({mem_like}) LIMIT 10", (db.uid(), *params))
    out = []
    for m in mems:
        out.append(f"[memory {m['id']}] {m['content']}")
    for r in reversed(feed):
        who = "User" if r["kind"] == "user" else "You"
        text = r["text"] if len(r["text"]) <= 600 else r["text"][:600] + "…"
        out.append(f"[{r['created_at'][:10]}] {who}: {text}")
    return "\n".join(out) if out else "No matches."


def _remember(a: RememberArgs) -> tuple[str, str]:
    data = MemoryCreate(content=a.content, category=a.category)
    if a.replaces_memory_id is not None:
        m = repo.update_memory(a.replaces_memory_id, MemoryUpdate(content=data.content, category=data.category))
        return _json(m), f"Updated memory: {m.content}"
    m = repo.create_memory(data, source="agent")
    return _json(m), f"Remembered: {m.content}"


def _forget(a: ForgetArgs) -> tuple[str, str]:
    m = repo.delete_memory(a.memory_id)
    return f"Deleted memory {m.id}.", f"Forgot: {m.content}"


def _update_cat_profile(a: PetUpdate) -> tuple[str, str]:
    changed = a.model_dump(exclude_unset=True)
    if not changed:
        raise ToolError("no fields given")
    pet = repo.update_pet(a)
    labels = {"foster_stage": "stage", "arrival_date": "arrival", "org_contact": "rescue contact", "foster_org": "rescue", "coat": "coat"}
    bits = []
    for k, v in changed.items():
        if k == "foster_stage":
            v = STAGE_LABELS.get(v, v)
        bits.append(f"{labels.get(k, k)} → {v}" if v not in (None, "") else f"cleared {labels.get(k, k)}")
    who = pet.name or "the cat"
    return _json(pet), f"Updated {who}'s profile: " + ", ".join(bits)


# Proposal (CONFIRM) tools: describe() builds the card shown to the user; run() executes after confirmation.

def _describe_create_event(a: EventCreate) -> dict:
    detail = [_when_event(a.start, a.all_day, a.recurrence, a.recurrence_until)]
    if r := _reminder(a.reminder_minutes):
        detail.append(r)
    return {"verb": "Add to calendar", "title": a.title, "detail": " · ".join(detail), "category": a.category}


def _describe_update_event(a: UpdateEventArgs) -> dict:
    ev = repo.get_event(a.event_id)
    patch = a.model_dump(exclude_unset=True, exclude={"event_id"})
    merged = {**ev.model_dump(), **{k: v for k, v in patch.items() if v is not None or k in ("end", "recurrence_until", "reminder_minutes")}}
    detail = [_when_event(merged["start"], merged["all_day"], merged["recurrence"], merged["recurrence_until"])]
    if r := _reminder(merged["reminder_minutes"]):
        detail.append(r)
    return {"verb": "Update event", "title": merged["title"], "detail": " · ".join(detail), "category": merged["category"]}


def _describe_delete_event(a: EventIdArgs) -> dict:
    ev = repo.get_event(a.event_id)
    return {"verb": "Delete event", "title": ev.title,
            "detail": _when_event(ev.start, ev.all_day, ev.recurrence, ev.recurrence_until), "category": ev.category}


def _describe_create_task(a: TaskCreate) -> dict:
    return {"verb": "Add task", "title": a.title, "detail": _when_task(a.due_date, a.due_time, a.recurrence)}


def _describe_update_task(a: UpdateTaskArgs) -> dict:
    t = repo.get_task(a.task_id)
    patch = a.model_dump(exclude_unset=True, exclude={"task_id"})
    if patch.get("completed") is True and len(patch) == 1:
        return {"verb": "Mark done", "title": t.title, "detail": _when_task(t.due_date, t.due_time, t.recurrence)}
    if patch.get("completed") is False and len(patch) == 1:
        return {"verb": "Mark not done", "title": t.title, "detail": _when_task(t.due_date, t.due_time, t.recurrence)}
    merged = {**t.model_dump(), **{k: v for k, v in patch.items() if v is not None or k in ("due_date", "due_time")}}
    return {"verb": "Update task", "title": merged["title"],
            "detail": _when_task(merged["due_date"], merged["due_time"], merged["recurrence"])}


def _describe_delete_task(a: TaskIdArgs) -> dict:
    t = repo.get_task(a.task_id)
    return {"verb": "Delete task", "title": t.title, "detail": _when_task(t.due_date, t.due_time, t.recurrence)}


class Tool:
    def __init__(self, kind: str, args: type[BaseModel], run: Callable, describe: Callable | None = None, changes: str | None = None):
        self.kind, self.args, self.run, self.describe, self.changes = kind, args, run, describe, changes


TOOLS: dict[str, Tool] = {
    "list_events": Tool("read", ListEventsArgs, _list_events),
    "list_tasks": Tool("read", ListTasksArgs, _list_tasks),
    "search_history": Tool("read", SearchArgs, _search_history),
    "remember": Tool("auto", RememberArgs, _remember, changes="memories"),
    "forget": Tool("auto", ForgetArgs, _forget, changes="memories"),
    "update_cat_profile": Tool("auto", PetUpdate, _update_cat_profile, changes="pet"),
    "create_event": Tool("confirm", EventCreate, lambda a: _json(repo.create_event(a)), _describe_create_event, "events"),
    "update_event": Tool("confirm", UpdateEventArgs,
                         lambda a: _json(repo.update_event(a.event_id, EventUpdate(**a.model_dump(exclude_unset=True, exclude={"event_id"})))),
                         _describe_update_event, "events"),
    "delete_event": Tool("confirm", EventIdArgs, lambda a: f"Deleted event {repo.delete_event(a.event_id).id}.", _describe_delete_event, "events"),
    "create_task": Tool("confirm", TaskCreate, lambda a: _json(repo.create_task(a)), _describe_create_task, "tasks"),
    "update_task": Tool("confirm", UpdateTaskArgs,
                        lambda a: _json(repo.update_task(a.task_id, TaskUpdate(**a.model_dump(exclude_unset=True, exclude={"task_id"})))),
                        _describe_update_task, "tasks"),
    "delete_task": Tool("confirm", TaskIdArgs, lambda a: f"Deleted task {repo.delete_task(a.task_id).id}.", _describe_delete_task, "tasks"),
}

assert set(TOOLS) == {t["name"] for t in TOOL_DEFS}


def validate(name: str, raw: Any) -> BaseModel:
    """Parse and validate tool input. Raises ToolError with a message the model can act on."""
    tool = TOOLS.get(name)
    if tool is None:
        raise ToolError(f"unknown tool {name!r}")
    if not isinstance(raw, dict):
        raise ToolError("input must be a JSON object")
    try:
        return tool.args.model_validate(raw)
    except ValidationError as e:
        problems = "; ".join(
            f"{'.'.join(str(p) for p in err['loc']) or 'input'}: {err['msg'].removeprefix('Value error, ')}"
            for err in e.errors()
        )
        raise ToolError(f"invalid arguments: {problems}")
