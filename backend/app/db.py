"""SQLite access through the standard library. The schema is small and created at startup."""

import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime
from typing import Iterator

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS pet (
    id              INTEGER PRIMARY KEY CHECK (id = 1),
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
    id              INTEGER PRIMARY KEY CHECK (id = 1),
    caregiver_name  TEXT NOT NULL DEFAULT '',
    timezone        TEXT NOT NULL DEFAULT 'UTC'
);

CREATE TABLE IF NOT EXISTS events (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    title             TEXT NOT NULL,
    notes             TEXT NOT NULL DEFAULT '',
    start             TEXT NOT NULL,          -- local wall-clock 'YYYY-MM-DDTHH:MM'
    end               TEXT,                   -- same format, optional
    all_day           INTEGER NOT NULL DEFAULT 0,
    category          TEXT NOT NULL DEFAULT 'other',
    recurrence        TEXT NOT NULL DEFAULT 'none',
    recurrence_until  TEXT,                   -- 'YYYY-MM-DD', inclusive
    reminder_minutes  INTEGER,                -- minutes before start; NULL = no reminder
    created_at        TEXT NOT NULL,
    updated_at        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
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

CREATE TABLE IF NOT EXISTS memories (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    content     TEXT NOT NULL,
    category    TEXT NOT NULL DEFAULT 'other',
    source      TEXT NOT NULL DEFAULT 'agent',  -- agent | user
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);

-- One API conversation window. The transcript inside a session is append-only.
CREATE TABLE IF NOT EXISTS sessions (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    system_prompt  TEXT NOT NULL,             -- frozen for the life of the session
    context_hash   TEXT NOT NULL,             -- hash of pet+memories last shown to the model
    summary        TEXT,                      -- written when the session is closed
    started_at     TEXT NOT NULL,
    last_active_at TEXT NOT NULL,
    closed_at      TEXT
);

-- Exact Responses API input items, in order, as sent to / received from the model
-- (user and developer messages, reasoning items, assistant messages, function calls and outputs).
CREATE TABLE IF NOT EXISTS api_items (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id  INTEGER NOT NULL REFERENCES sessions(id),
    item        TEXT NOT NULL,               -- JSON
    created_at  TEXT NOT NULL
);

-- What the user sees in the chat. Separate from the model transcript.
CREATE TABLE IF NOT EXISTS feed (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    kind        TEXT NOT NULL,               -- user | assistant | proposal | notice
    text        TEXT NOT NULL DEFAULT '',
    data        TEXT,                        -- JSON payload (proposal details)
    created_at  TEXT NOT NULL
);

-- Write-tool calls waiting for the user's confirmation.
CREATE TABLE IF NOT EXISTS pending_actions (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id    INTEGER NOT NULL REFERENCES sessions(id),
    feed_id       INTEGER NOT NULL REFERENCES feed(id),
    calls         TEXT NOT NULL,             -- JSON: every tool_use in the turn, in order
    status        TEXT NOT NULL DEFAULT 'pending',  -- pending | confirmed | declined | dismissed | expired
    created_at    TEXT NOT NULL
);
"""

_lock = threading.RLock()
_conn: sqlite3.Connection | None = None


def now_iso() -> str:
    return datetime.now().isoformat(timespec="seconds")


def connect() -> sqlite3.Connection:
    global _conn
    if _conn is None:
        config.DB_PATH.parent.mkdir(parents=True, exist_ok=True)
        _conn = sqlite3.connect(config.DB_PATH, check_same_thread=False, isolation_level=None)
        _conn.row_factory = sqlite3.Row
        _conn.execute("PRAGMA foreign_keys = ON")
        _conn.execute("PRAGMA journal_mode = WAL")
        _conn.executescript(SCHEMA)
        ts = now_iso()
        _conn.execute("INSERT OR IGNORE INTO pet (id, updated_at) VALUES (1, ?)", (ts,))
        _conn.execute("INSERT OR IGNORE INTO settings (id) VALUES (1)")
    return _conn


def reset_for_tests(path) -> None:
    """Point the module at a fresh database file (used by tests)."""
    global _conn
    if _conn is not None:
        _conn.close()
    _conn = None
    config.DB_PATH = path
    connect()


@contextmanager
def tx() -> Iterator[sqlite3.Connection]:
    """Serialized transaction. Single user, so one lock is plenty."""
    conn = connect()
    with _lock:
        conn.execute("BEGIN")
        try:
            yield conn
            conn.execute("COMMIT")
        except BaseException:
            conn.execute("ROLLBACK")
            raise


def query(sql: str, params: tuple = ()) -> list[sqlite3.Row]:
    conn = connect()
    with _lock:
        return conn.execute(sql, params).fetchall()


def query_one(sql: str, params: tuple = ()) -> sqlite3.Row | None:
    rows = query(sql, params)
    return rows[0] if rows else None
