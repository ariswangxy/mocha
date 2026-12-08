"""Database access: SQLite locally, Postgres (Neon) when DATABASE_URL is set.

The rest of the app writes plain SQL with `?` placeholders and gets rows it can index by
column name. This module hides the two small differences between the engines: placeholder
style and how id columns are declared. Every user-owned table has a user_id column, and the
signed-in user for the current request lives in a context variable (see uid()).
"""

import contextvars
import logging
import sqlite3
import threading
import time
from contextlib import contextmanager
from datetime import datetime
from typing import Any, Iterator

from . import config

log = logging.getLogger("mocha.db")

# {id} is the auto-increment primary key; {ref} the type of a column that points at one.
SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id               {id},
    username         TEXT NOT NULL UNIQUE,
    password_hash    TEXT NOT NULL,
    created_at       TEXT NOT NULL,
    turn_lock_until  BIGINT,                -- epoch seconds; set while a chat turn runs
    is_demo          INTEGER NOT NULL DEFAULT 0,
    expires_at       BIGINT                 -- epoch seconds; demo accounts are deleted after this
);

CREATE TABLE IF NOT EXISTS auth_tokens (
    token_hash  TEXT PRIMARY KEY,           -- sha256 of the bearer token; the token itself is never stored
    user_id     {ref} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  BIGINT NOT NULL             -- epoch seconds
);

CREATE TABLE IF NOT EXISTS rate_limits (
    key           TEXT NOT NULL,
    window_start  BIGINT NOT NULL,          -- epoch seconds
    hits          INTEGER NOT NULL,
    expires_at    BIGINT,                   -- epoch seconds: end of the window
    PRIMARY KEY (key, window_start)
);

CREATE TABLE IF NOT EXISTS pet (
    user_id         {ref} PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    name            TEXT NOT NULL DEFAULT '',
    foster_stage    TEXT NOT NULL DEFAULT 'unknown',
    arrival_date    TEXT,
    age             TEXT NOT NULL DEFAULT '',
    sex             TEXT NOT NULL DEFAULT '',
    coat            TEXT NOT NULL DEFAULT '',
    weight          TEXT NOT NULL DEFAULT '',
    foster_org      TEXT NOT NULL DEFAULT '',
    org_contact     TEXT NOT NULL DEFAULT '',
    vet             TEXT NOT NULL DEFAULT '',
    notes           TEXT NOT NULL DEFAULT '',
    updated_at      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
    user_id         {ref} PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    caregiver_name  TEXT NOT NULL DEFAULT '',
    timezone        TEXT NOT NULL DEFAULT 'UTC'
);

CREATE TABLE IF NOT EXISTS events (
    id                {id},
    user_id           {ref} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title             TEXT NOT NULL,
    notes             TEXT NOT NULL DEFAULT '',
    start             TEXT NOT NULL,          -- local wall-clock 'YYYY-MM-DDTHH:MM'
    "end"             TEXT,                   -- same format, optional
    all_day           INTEGER NOT NULL DEFAULT 0,
    category          TEXT NOT NULL DEFAULT 'other',
    recurrence        TEXT NOT NULL DEFAULT 'none',
    recurrence_until  TEXT,                   -- 'YYYY-MM-DD', inclusive
    reminder_minutes  INTEGER,                -- minutes before start; NULL = no reminder
    created_at        TEXT NOT NULL,
    updated_at        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS events_user ON events (user_id);

CREATE TABLE IF NOT EXISTS tasks (
    id            {id},
    user_id       {ref} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title         TEXT NOT NULL,
    notes         TEXT NOT NULL DEFAULT '',
    due_date      TEXT,                       -- 'YYYY-MM-DD'
    due_time      TEXT,                       -- 'HH:MM'
    recurrence    TEXT NOT NULL DEFAULT 'none',
    completed     INTEGER NOT NULL DEFAULT 0,
    completed_at  TEXT,
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tasks_user ON tasks (user_id);

CREATE TABLE IF NOT EXISTS memories (
    id          {id},
    user_id     {ref} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content     TEXT NOT NULL,
    category    TEXT NOT NULL DEFAULT 'other',
    source      TEXT NOT NULL DEFAULT 'agent',  -- agent | user
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS memories_user ON memories (user_id);

-- One API conversation window. The transcript inside a session is append-only.
CREATE TABLE IF NOT EXISTS sessions (
    id             {id},
    user_id        {ref} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    system_prompt  TEXT NOT NULL,             -- frozen for the life of the session
    context_hash   TEXT NOT NULL,             -- hash of pet+memories last shown to the model
    summary        TEXT,                      -- written when the session is closed
    started_at     TEXT NOT NULL,
    last_active_at TEXT NOT NULL,
    closed_at      TEXT
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);

-- Exact Responses API input items, in order, as sent to / received from the model.
-- Owned through their session.
CREATE TABLE IF NOT EXISTS api_items (
    id          {id},
    session_id  {ref} NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    item        TEXT NOT NULL,               -- JSON
    created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS api_items_session ON api_items (session_id);

-- What the user sees in the chat. Separate from the model transcript.
CREATE TABLE IF NOT EXISTS feed (
    id          {id},
    user_id     {ref} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind        TEXT NOT NULL,               -- user | assistant | proposal | notice
    text        TEXT NOT NULL DEFAULT '',
    data        TEXT,                        -- JSON payload (proposal details)
    created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS feed_user ON feed (user_id, id);

-- Write-tool calls waiting for the user's confirmation.
CREATE TABLE IF NOT EXISTS pending_actions (
    id            {id},
    user_id       {ref} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_id    {ref} NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    feed_id       {ref} NOT NULL REFERENCES feed(id) ON DELETE CASCADE,
    calls         TEXT NOT NULL,             -- JSON: every function call in the turn, in order
    status        TEXT NOT NULL DEFAULT 'pending',  -- pending | confirmed | declined | dismissed | expired
    created_at    TEXT NOT NULL
);
"""

# Columns added after a table first shipped: (table, column, definition).
_ADDED_COLUMNS = [
    ("users", "is_demo", "INTEGER NOT NULL DEFAULT 0"),
    ("users", "expires_at", "BIGINT"),
    ("rate_limits", "expires_at", "BIGINT"),
]

_SQLITE_TYPES = {"id": "INTEGER PRIMARY KEY AUTOINCREMENT", "ref": "INTEGER"}
_PG_TYPES = {"id": "BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY", "ref": "BIGINT"}


# ---------------- the signed-in user ----------------

_user: contextvars.ContextVar[int | None] = contextvars.ContextVar("mocha_user", default=None)


def set_user(user_id: int | None) -> contextvars.Token:
    return _user.set(user_id)


def uid() -> int:
    """The signed-in user for this request. Fails closed: no user, no data."""
    u = _user.get()
    if u is None:
        raise RuntimeError("no signed-in user for this request")
    return u


@contextmanager
def as_user(user_id: int) -> Iterator[None]:
    token = _user.set(user_id)
    try:
        yield
    finally:
        _user.reset(token)


# ---------------- connections ----------------


class Conn:
    """A connection with one SQL dialect (`?` placeholders) on either engine."""

    def __init__(self, raw: Any, pg: bool):
        self.raw = raw
        self.pg = pg

    def execute(self, sql: str, params: tuple = ()):
        if self.pg:
            sql = sql.replace("%", "%%").replace("?", "%s")
        return self.raw.execute(sql, params)

    def insert(self, sql: str, params: tuple = ()) -> int:
        """Run an INSERT and return the new row's id."""
        return self.execute(sql + " RETURNING id", params).fetchone()["id"]


_lock = threading.RLock()  # one shared connection per process; statements are serialized
_conn: Conn | None = None
_last_used = 0.0


def now_iso() -> str:
    return datetime.now().isoformat(timespec="seconds")


def engine() -> str:
    return "postgres" if config.DATABASE_URL else "sqlite"


def connect() -> Conn:
    global _conn, _last_used
    with _lock:
        if _conn is not None and _conn.pg and time.monotonic() - _last_used > 30:
            _conn = _check_pg(_conn)  # Neon may have closed an idle connection
        if _conn is None:
            _conn = _open_pg() if config.DATABASE_URL else _open_sqlite()
        _last_used = time.monotonic()
        return _conn


def _open_pg() -> Conn:
    import psycopg
    from psycopg.rows import dict_row

    # prepare_threshold=None: no server-side prepared statements, which a pooler
    # (Neon's pooled DATABASE_URL) may route to a different backend connection.
    raw = psycopg.connect(config.DATABASE_URL, autocommit=True, row_factory=dict_row,
                          prepare_threshold=None, connect_timeout=10)
    conn = Conn(raw, pg=True)
    with raw.transaction():
        # Serialize schema creation across cold starts that race each other.
        raw.execute("SELECT pg_advisory_xact_lock(727469)")
        raw.execute(SCHEMA.format(**_PG_TYPES))
        for table, col, ddl in _ADDED_COLUMNS:
            raw.execute(f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {col} {ddl}")
    return conn


def _check_pg(conn: Conn) -> Conn | None:
    try:
        conn.raw.execute("SELECT 1")
        return conn
    except Exception:
        log.info("reconnecting to Postgres")
        try:
            conn.raw.close()
        except Exception:
            pass
        return None


def _open_sqlite() -> Conn:
    if config.ON_VERCEL:
        raise RuntimeError(
            "DATABASE_URL is not set. Connect a Neon Postgres database to this Vercel project "
            "(Storage → Neon), then redeploy."
        )
    path = config.DB_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    raw = _sqlite(path)
    if _is_single_user_schema(raw):
        # Databases from before accounts existed have no user_id columns. Keep the old
        # file next to the new one rather than guessing whose data it is.
        raw.close()
        backup = path.with_name(path.stem + ".pre-accounts" + path.suffix)
        for suffix in ("", "-wal", "-shm"):
            old = path.with_name(path.name + suffix)
            if old.exists():
                old.rename(backup.with_name(backup.name + suffix))
        log.warning("moved the single-user database to %s; starting a fresh one", backup.name)
        raw = _sqlite(path)
    raw.executescript(SCHEMA.format(**_SQLITE_TYPES))
    for table, col, ddl in _ADDED_COLUMNS:
        if col not in [r["name"] for r in raw.execute(f"PRAGMA table_info({table})").fetchall()]:
            raw.execute(f"ALTER TABLE {table} ADD COLUMN {col} {ddl}")
    return Conn(raw, pg=False)


def _sqlite(path) -> sqlite3.Connection:
    raw = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
    raw.row_factory = sqlite3.Row
    raw.execute("PRAGMA foreign_keys = ON")
    raw.execute("PRAGMA journal_mode = WAL")
    return raw


def _is_single_user_schema(raw: sqlite3.Connection) -> bool:
    cols = [r["name"] for r in raw.execute("PRAGMA table_info(pet)").fetchall()]
    return bool(cols) and "user_id" not in cols


def close() -> None:
    global _conn
    with _lock:
        if _conn is not None:
            try:
                _conn.raw.close()
            except Exception:
                pass
        _conn = None


def reset_for_tests(target) -> None:
    """Point the module at a fresh, empty database: a SQLite path, or a Postgres URL."""
    close()
    if isinstance(target, str) and target.startswith("postgres"):
        import psycopg

        with psycopg.connect(target, autocommit=True) as raw:
            raw.execute("DROP SCHEMA public CASCADE; CREATE SCHEMA public")
        config.DATABASE_URL = target
    else:
        config.DATABASE_URL = ""
        config.DB_PATH = target
    connect()


# ---------------- queries ----------------


@contextmanager
def tx() -> Iterator[Conn]:
    """A transaction. Statements on the shared connection are serialized by one lock."""
    with _lock:
        conn = connect()
        if conn.pg:
            with conn.raw.transaction():
                yield conn
        else:
            conn.raw.execute("BEGIN")
            try:
                yield conn
                conn.raw.execute("COMMIT")
            except BaseException:
                conn.raw.execute("ROLLBACK")
                raise


def query(sql: str, params: tuple = ()) -> list:
    with _lock:
        return connect().execute(sql, params).fetchall()


def query_one(sql: str, params: tuple = ()):
    rows = query(sql, params)
    return rows[0] if rows else None
