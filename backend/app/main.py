"""Mocha backend: REST API for the app plus the agent endpoints.

Runs locally with uvicorn (SQLite) and on Vercel as a Python Function behind /api (Postgres).
Everything except /health and the sign-up / sign-in routes needs a bearer token.
"""

import logging
from contextlib import asynccontextmanager
from datetime import date

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ValidationError

from . import auth, config, db, demo, ratelimit, repo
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

log = logging.getLogger("mocha")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        db.connect()
    except Exception as e:  # reported by /health; don't take the whole app down
        log.error("database unavailable at startup: %s", e)
    yield


class StripApiPrefix:
    """On Vercel the API is served under /api; locally it is served at the root. Accept both."""

    def __init__(self, inner):
        self.inner = inner

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            path = scope["path"]
            if path == "/api" or path.startswith("/api/"):
                scope = dict(scope, path=path[4:] or "/", raw_path=(path[4:] or "/").encode())
        await self.inner(scope, receive, send)


app = FastAPI(title="Mocha", version="1.0.0", lifespan=lifespan)
# Auth is a bearer token in a header (never a cookie), so allowing any origin is safe:
# a browser on another site has no way to attach the token.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.add_middleware(StripApiPrefix)

# Every route on this router needs a signed-in user.
api = APIRouter(dependencies=[Depends(auth.require_user)])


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
    try:
        db.connect()
    except Exception as e:
        log.error("health: database unavailable: %s", e)
        raise HTTPException(503, "The database isn't reachable. Check DATABASE_URL.")
    allowed, needs_code = auth.signup_open()
    return {"ok": True, "model": config.MODEL, "database": db.engine(),
            "signup": "invite" if needs_code else ("open" if allowed else "closed"), "demo": config.DEMO_ENABLED}


# ---------- accounts ----------


class Credentials(BaseModel):
    username: str = Field(max_length=64)
    password: str = Field(max_length=256)


class SignUp(Credentials):
    invite_code: str | None = Field(default=None, max_length=256)


class Session(BaseModel):
    token: str
    username: str
    demo: bool = False


class DemoRequest(BaseModel):
    timezone: str | None = Field(default=None, max_length=64)


@app.post("/auth/signup", response_model=Session, status_code=201)
def signup(body: SignUp, request: Request):
    ratelimit.hit(f"signup:ip:{auth.client_ip(request)}", config.SIGNUP_PER_HOUR, 3600,
                  "Too many new accounts from here. Try again later.")
    user_id = auth.create_user(body.username, body.password, body.invite_code)
    return Session(token=auth.issue_token(user_id), username=auth.normalize_username(body.username))


@app.post("/auth/login", response_model=Session)
def login(body: Credentials, request: Request):
    msg = "Too many sign-in attempts. Try again in a few minutes."
    ratelimit.hit(f"login:ip:{auth.client_ip(request)}", config.LOGIN_PER_15MIN, 900, msg)
    ratelimit.hit(f"login:user:{auth.normalize_username(body.username)}", config.LOGIN_PER_15MIN, 900, msg)
    user_id = auth.authenticate(body.username, body.password)
    if user_id is None:
        raise HTTPException(401, "That username and password don't match.")
    return Session(token=auth.issue_token(user_id), username=auth.normalize_username(body.username))


@app.post("/auth/demo", response_model=Session, status_code=201)
def start_demo(body: DemoRequest, request: Request):
    if not config.DEMO_ENABLED:
        raise HTTPException(404, "The demo isn't available on this server.")
    ratelimit.hit(f"demo:ip:{auth.client_ip(request)}", config.DEMO_PER_HOUR, 3600,
                  "You've started a few demos already. Try again in a little while.")
    token, username = demo.create_demo_account(body.timezone)
    return Session(token=token, username=username, demo=True)


@api.get("/auth/me")
def me(user: dict = Depends(auth.require_user)) -> dict:
    return {"username": user["username"], "demo": user["demo"], "expires_at": user["expires_at"]}


@api.post("/auth/logout", status_code=204)
def logout(request: Request):
    auth.revoke_token(auth.bearer(request) or "")


def _chat_limits(user: dict) -> None:
    """Model calls cost money: cap them per user and for the whole server."""
    u = db.uid()
    if user["demo"]:  # a fixed allowance for the life of a demo account
        ratelimit.hit(f"chat:demo:{u}", config.DEMO_CHAT_LIMIT, 10 * 365 * 86400,
                      "That's the end of the demo chat. Thanks for trying Mocha!")
    ratelimit.hit(f"chat:user:{u}:10m", config.CHAT_PER_10MIN, 600, "You're sending messages quickly. Give it a few minutes.")
    ratelimit.hit(f"chat:user:{u}:day", config.CHAT_PER_DAY, 86400, "That's Mocha's limit for today. It resets tomorrow.")
    ratelimit.hit("chat:global:day", config.GLOBAL_CHAT_PER_DAY, 86400, "Mocha is resting for today. Please try again tomorrow.")


# ---------- pet & settings ----------

@api.get("/pet", response_model=Pet)
def get_pet():
    return repo.get_pet()


@api.patch("/pet", response_model=Pet)
def patch_pet(body: PetUpdate):
    return _guard(repo.update_pet, body)


@api.get("/settings", response_model=Settings)
def get_settings():
    return repo.get_settings()


@api.patch("/settings", response_model=Settings)
def patch_settings(body: SettingsUpdate):
    return repo.update_settings(body)


# ---------- events ----------

@api.get("/events", response_model=list[Occurrence])
def list_events(start: date = Query(...), end: date = Query(...)):
    if end < start or (end - start).days > 400:
        raise HTTPException(422, "invalid range")
    return repo.list_occurrences(start, end)


@api.get("/events/{event_id}", response_model=Event)
def get_event(event_id: int):
    return _guard(repo.get_event, event_id)


@api.post("/events", response_model=Event, status_code=201)
def create_event(body: EventCreate):
    return _guard(repo.create_event, body)


@api.patch("/events/{event_id}", response_model=Event)
def update_event(event_id: int, body: EventUpdate):
    return _guard(repo.update_event, event_id, body)


@api.delete("/events/{event_id}", status_code=204)
def delete_event(event_id: int):
    _guard(repo.delete_event, event_id)


# ---------- tasks ----------

@api.get("/tasks", response_model=list[Task])
def list_tasks():
    return repo.list_tasks("all")


@api.get("/tasks/{task_id}", response_model=Task)
def get_task(task_id: int):
    return _guard(repo.get_task, task_id)


@api.post("/tasks", response_model=Task, status_code=201)
def create_task(body: TaskCreate):
    return _guard(repo.create_task, body)


@api.patch("/tasks/{task_id}", response_model=Task)
def update_task(task_id: int, body: TaskUpdate):
    return _guard(repo.update_task, task_id, body)


@api.post("/tasks/{task_id}/complete", response_model=Task)
def complete_task(task_id: int):
    return _guard(repo.complete_task, task_id)


@api.post("/tasks/{task_id}/uncomplete", response_model=Task)
def uncomplete_task(task_id: int):
    return _guard(repo.uncomplete_task, task_id)


@api.delete("/tasks/{task_id}", status_code=204)
def delete_task(task_id: int):
    _guard(repo.delete_task, task_id)


# ---------- memories ----------

@api.get("/memories", response_model=list[Memory])
def list_memories():
    return repo.list_memories()


@api.post("/memories", response_model=Memory, status_code=201)
def create_memory(body: MemoryCreate):
    return repo.create_memory(body, source="user")


@api.patch("/memories/{memory_id}", response_model=Memory)
def update_memory(memory_id: int, body: MemoryUpdate):
    return _guard(repo.update_memory, memory_id, body)


@api.delete("/memories/{memory_id}", status_code=204)
def delete_memory(memory_id: int):
    _guard(repo.delete_memory, memory_id)


# ---------- chat ----------

@api.get("/chat/feed", response_model=list[FeedItem])
def chat_feed(before_id: int | None = None, limit: int = Query(50, ge=1, le=200)):
    return loop.list_feed(before_id, limit)


@api.post("/chat", response_model=ChatResponse)
def chat(body: ChatRequest, user: dict = Depends(auth.require_user)):
    _chat_limits(user)
    try:
        return loop.handle_message(body.message.strip(), body.timezone)
    except loop.Busy as e:
        raise HTTPException(409, str(e))
    except loop.ChatError as e:
        raise HTTPException(503, str(e))


@api.post("/chat/actions/{action_id}", response_model=ChatResponse)
def decide(action_id: int, body: ActionDecision, user: dict = Depends(auth.require_user)):
    if body.approve:
        _chat_limits(user)  # approving runs the model once more for the follow-up
    try:
        return loop.handle_decision(action_id, body.approve, body.timezone)
    except loop.ChatError as e:
        raise HTTPException(409, str(e))


@api.delete("/chat", status_code=204)
def reset_chat():
    try:
        loop.reset_conversation()
    except loop.Busy as e:
        raise HTTPException(409, str(e))


app.include_router(api)
