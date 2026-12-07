"""Mocha backend: REST API for the mobile app plus the agent endpoints."""

import logging
from contextlib import asynccontextmanager
from datetime import date

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError

from . import config, db, repo
from .agent import loop
from .schemas import (
    ActionDecision,
    ChatRequest,
    ChatResponse,
    Event,
    EventCreate,
    EventUpdate,
    FeedItem,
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

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

@asynccontextmanager
async def lifespan(_app: FastAPI):
    db.connect()
    yield


app = FastAPI(title="Mocha", version="1.0.0", lifespan=lifespan)
# The app talks to this server over the local network from Expo Go; no cookies or auth.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def _guard(fn, *args):
    """Run a repo call, mapping domain errors to HTTP errors."""
    try:
        return fn(*args)
    except repo.NotFound as e:
        raise HTTPException(404, str(e))
    except (ValidationError, ValueError) as e:
        raise HTTPException(422, str(e))


@app.get("/health")
def health() -> dict:
    return {"ok": True, "model": config.MODEL}


# ---------- pet & settings ----------

@app.get("/pet", response_model=Pet)
def get_pet():
    return repo.get_pet()


@app.patch("/pet", response_model=Pet)
def patch_pet(body: PetUpdate):
    return _guard(repo.update_pet, body)


@app.get("/settings", response_model=Settings)
def get_settings():
    return repo.get_settings()


@app.patch("/settings", response_model=Settings)
def patch_settings(body: SettingsUpdate):
    return repo.update_settings(body)


# ---------- events ----------

@app.get("/events", response_model=list[Occurrence])
def list_events(start: date = Query(...), end: date = Query(...)):
    if end < start or (end - start).days > 400:
        raise HTTPException(422, "invalid range")
    return repo.list_occurrences(start, end)


@app.get("/events/{event_id}", response_model=Event)
def get_event(event_id: int):
    return _guard(repo.get_event, event_id)


@app.post("/events", response_model=Event, status_code=201)
def create_event(body: EventCreate):
    return _guard(repo.create_event, body)


@app.patch("/events/{event_id}", response_model=Event)
def update_event(event_id: int, body: EventUpdate):
    return _guard(repo.update_event, event_id, body)


@app.delete("/events/{event_id}", status_code=204)
def delete_event(event_id: int):
    _guard(repo.delete_event, event_id)


# ---------- tasks ----------

@app.get("/tasks", response_model=list[Task])
def list_tasks():
    return repo.list_tasks("all")


@app.get("/tasks/{task_id}", response_model=Task)
def get_task(task_id: int):
    return _guard(repo.get_task, task_id)


@app.post("/tasks", response_model=Task, status_code=201)
def create_task(body: TaskCreate):
    return _guard(repo.create_task, body)


@app.patch("/tasks/{task_id}", response_model=Task)
def update_task(task_id: int, body: TaskUpdate):
    return _guard(repo.update_task, task_id, body)


@app.post("/tasks/{task_id}/complete", response_model=Task)
def complete_task(task_id: int):
    return _guard(repo.complete_task, task_id)


@app.post("/tasks/{task_id}/uncomplete", response_model=Task)
def uncomplete_task(task_id: int):
    return _guard(repo.uncomplete_task, task_id)


@app.delete("/tasks/{task_id}", status_code=204)
def delete_task(task_id: int):
    _guard(repo.delete_task, task_id)


# ---------- memories ----------

@app.get("/memories", response_model=list[Memory])
def list_memories():
    return repo.list_memories()


@app.post("/memories", response_model=Memory, status_code=201)
def create_memory(body: MemoryCreate):
    return repo.create_memory(body, source="user")


@app.patch("/memories/{memory_id}", response_model=Memory)
def update_memory(memory_id: int, body: MemoryUpdate):
    return _guard(repo.update_memory, memory_id, body)


@app.delete("/memories/{memory_id}", status_code=204)
def delete_memory(memory_id: int):
    _guard(repo.delete_memory, memory_id)


# ---------- chat ----------

@app.get("/chat/feed", response_model=list[FeedItem])
def chat_feed(before_id: int | None = None, limit: int = Query(50, ge=1, le=200)):
    return loop.list_feed(before_id, limit)


@app.post("/chat", response_model=ChatResponse)
def chat(body: ChatRequest):
    try:
        return loop.handle_message(body.message.strip(), body.timezone)
    except loop.ChatError as e:
        raise HTTPException(503, str(e))


@app.post("/chat/actions/{action_id}", response_model=ChatResponse)
def decide(action_id: int, body: ActionDecision):
    try:
        return loop.handle_decision(action_id, body.approve, body.timezone)
    except loop.ChatError as e:
        raise HTTPException(409, str(e))


@app.delete("/chat", status_code=204)
def reset_chat():
    loop.reset_conversation()
