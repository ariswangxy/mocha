"""Data access for pet, settings, events, tasks and memories.

Both the REST routes and the agent's tools go through these functions, so validation
and behavior are identical no matter who makes the change.
"""

from datetime import date

from . import db, recurrence
from .schemas import (
    Event,
    EventCreate,
    EventUpdate,
    Memory,
    MemoryCreate,
    MemoryUpdate,
    Occurrence,
    Pet,
    PetUpdate,
    Settings,
    SettingsUpdate,
    Task,
    TaskCreate,
    TaskUpdate,
)


class NotFound(Exception):
    pass


def _update(table: str, row_id: int, fields: dict, touch: bool = True) -> None:
    if touch:
        fields = {**fields, "updated_at": db.now_iso()}
    if not fields:
        return
    cols = ", ".join(f'"{k}" = ?' for k in fields)
    with db.tx() as c:
        cur = c.execute(f"UPDATE {table} SET {cols} WHERE id = ?", (*fields.values(), row_id))
        if cur.rowcount == 0:
            raise NotFound(f"{table[:-1] if table.endswith('s') else table} {row_id} not found")


# ---------- Pet & settings ----------

def get_pet() -> Pet:
    return Pet(**dict(db.query_one("SELECT * FROM pet WHERE id = 1")))


def update_pet(patch: PetUpdate) -> Pet:
    fields = patch.model_dump(exclude_unset=True)
    # Text columns are NOT NULL; treat an explicit null as "clear".
    fields = {k: ("" if v is None and k != "arrival_date" else v) for k, v in fields.items()}
    _update("pet", 1, fields)
    return get_pet()


def get_settings() -> Settings:
    return Settings(**dict(db.query_one("SELECT caregiver_name, timezone FROM settings WHERE id = 1")))


def update_settings(patch: SettingsUpdate) -> Settings:
    fields = {k: v for k, v in patch.model_dump(exclude_unset=True).items() if v is not None}
    _update("settings", 1, fields, touch=False)
    return get_settings()


def set_timezone(tz: str | None) -> None:
    if tz and tz != get_settings().timezone:
        update_settings(SettingsUpdate(timezone=tz))


def today() -> date:
    return recurrence.today_in(get_settings().timezone)


# ---------- Events ----------

def _event(row) -> Event:
    d = dict(row)
    d["all_day"] = bool(d["all_day"])
    return Event(**d)


def get_event(event_id: int) -> Event:
    row = db.query_one("SELECT * FROM events WHERE id = ?", (event_id,))
    if not row:
        raise NotFound(f"event {event_id} not found")
    return _event(row)


def create_event(data: EventCreate) -> Event:
    ts = db.now_iso()
    d = data.model_dump()
    with db.tx() as c:
        cur = c.execute(
            """INSERT INTO events (title, notes, start, "end", all_day, category, recurrence,
                                   recurrence_until, reminder_minutes, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (d["title"], d["notes"], d["start"], d["end"], int(d["all_day"]), d["category"],
             d["recurrence"], d["recurrence_until"], d["reminder_minutes"], ts, ts),
        )
    return get_event(cur.lastrowid)


def update_event(event_id: int, patch: EventUpdate) -> Event:
    current = get_event(event_id)
    fields = patch.model_dump(exclude_unset=True)
    for required in ("title", "start", "all_day", "category", "recurrence", "notes"):
        if required in fields and fields[required] is None:
            del fields[required]  # these can't be cleared, only changed
    # Re-validate the merged event so updates obey the same rules as creates.
    EventCreate(**{**current.model_dump(include=set(EventCreate.model_fields)), **fields})
    if "all_day" in fields:
        fields["all_day"] = int(fields["all_day"])
    _update("events", event_id, fields)
    return get_event(event_id)


def delete_event(event_id: int) -> Event:
    ev = get_event(event_id)
    with db.tx() as c:
        c.execute("DELETE FROM events WHERE id = ?", (event_id,))
    return ev


def list_occurrences(start: date, end: date) -> list[Occurrence]:
    rows = db.query(
        """SELECT * FROM events
           WHERE substr(start, 1, 10) <= ?
             AND (recurrence != 'none' OR substr(start, 1, 10) >= ?)
             AND (recurrence_until IS NULL OR recurrence_until >= ?)""",
        (end.isoformat(), start.isoformat(), start.isoformat()),
    )
    out: list[Occurrence] = []
    for row in rows:
        ev = _event(row)
        for s, e in recurrence.occurrences(ev.start, ev.end, ev.recurrence, ev.recurrence_until, start, end):
            out.append(Occurrence(**ev.model_dump(), occurrence_start=s, occurrence_end=e))
    out.sort(key=lambda o: (o.occurrence_start[:10], not o.all_day, o.occurrence_start))
    return out


# ---------- Tasks ----------

def _task(row) -> Task:
    d = dict(row)
    d["completed"] = bool(d["completed"])
    return Task(**d)


def get_task(task_id: int) -> Task:
    row = db.query_one("SELECT * FROM tasks WHERE id = ?", (task_id,))
    if not row:
        raise NotFound(f"task {task_id} not found")
    return _task(row)


def list_tasks(status: str = "all") -> list[Task]:
    where = {"open": "WHERE completed = 0", "completed": "WHERE completed = 1"}.get(status, "")
    rows = db.query(
        f"""SELECT * FROM tasks {where}
            ORDER BY completed, due_date IS NULL, due_date, due_time IS NULL, due_time,
                     completed_at DESC, id"""
    )
    return [_task(r) for r in rows]


def create_task(data: TaskCreate) -> Task:
    ts = db.now_iso()
    with db.tx() as c:
        cur = c.execute(
            """INSERT INTO tasks (title, notes, due_date, due_time, recurrence, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (data.title, data.notes, data.due_date, data.due_time, data.recurrence, ts, ts),
        )
    return get_task(cur.lastrowid)


def update_task(task_id: int, patch: TaskUpdate) -> Task:
    current = get_task(task_id)
    fields = patch.model_dump(exclude_unset=True)
    for required in ("title", "notes", "recurrence", "completed"):
        if required in fields and fields[required] is None:
            del fields[required]
    completed = fields.pop("completed", None)
    merged = {**current.model_dump(include=set(TaskCreate.model_fields)), **fields}
    TaskCreate(**merged)  # same rules as create
    if fields:
        _update("tasks", task_id, fields)
    if completed is True and not current.completed:
        return complete_task(task_id)
    if completed is False and current.completed:
        return uncomplete_task(task_id)
    return get_task(task_id)


def complete_task(task_id: int) -> Task:
    """Mark done. A repeating task hands its recurrence on to a fresh copy with the next due date."""
    t = get_task(task_id)
    if t.completed:
        return t
    ts = db.now_iso()
    with db.tx() as c:
        c.execute(
            "UPDATE tasks SET completed = 1, completed_at = ?, updated_at = ? WHERE id = ?",
            (ts, ts, task_id),
        )
        if t.recurrence != "none" and t.due_date:
            nxt = recurrence.next_due(t.due_date, t.recurrence, today())
            c.execute(
                """INSERT INTO tasks (title, notes, due_date, due_time, recurrence, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (t.title, t.notes, nxt, t.due_time, t.recurrence, ts, ts),
            )
            c.execute("UPDATE tasks SET recurrence = 'none' WHERE id = ?", (task_id,))
    return get_task(task_id)


def uncomplete_task(task_id: int) -> Task:
    get_task(task_id)
    _update("tasks", task_id, {"completed": 0, "completed_at": None})
    return get_task(task_id)


def delete_task(task_id: int) -> Task:
    t = get_task(task_id)
    with db.tx() as c:
        c.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
    return t


# ---------- Memories ----------

def list_memories() -> list[Memory]:
    rows = db.query(
        "SELECT * FROM memories ORDER BY category = 'instruction' DESC, created_at DESC, id DESC"
    )
    return [Memory(**dict(r)) for r in rows]


def get_memory(memory_id: int) -> Memory:
    row = db.query_one("SELECT * FROM memories WHERE id = ?", (memory_id,))
    if not row:
        raise NotFound(f"memory {memory_id} not found")
    return Memory(**dict(row))


def create_memory(data: MemoryCreate, source: str = "agent") -> Memory:
    ts = db.now_iso()
    with db.tx() as c:
        cur = c.execute(
            "INSERT INTO memories (content, category, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
            (data.content.strip(), data.category, source, ts, ts),
        )
    return get_memory(cur.lastrowid)


def update_memory(memory_id: int, patch: MemoryUpdate) -> Memory:
    fields = {k: v for k, v in patch.model_dump(exclude_unset=True).items() if v is not None}
    _update("memories", memory_id, fields)
    return get_memory(memory_id)


def delete_memory(memory_id: int) -> Memory:
    m = get_memory(memory_id)
    with db.tx() as c:
        c.execute("DELETE FROM memories WHERE id = ?", (memory_id,))
    return m
