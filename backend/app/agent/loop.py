"""The Mocha agent: a manual function-calling loop with a human confirmation step.

Flow for one user message:
  1. Find (or rotate to) the current session. A session is one append-only transcript of
     Responses API input items, with frozen instructions.
  2. Append the user message, then a short developer note with the local time (and a fresh
     snapshot if the profile or memories changed outside the chat).
  3. Call the model. Read tools and memory/profile tools run immediately and the loop
     continues. Calendar and task tools are validated, then held: the turn pauses and the
     user sees a proposal card.
  4. When the user confirms, the held calls run and the loop resumes with their outputs.
     If they decline, the outputs say so and the model is not called again. If they just
     keep chatting, the proposal is dismissed and the next turn says why.

Nothing about a turn is written to the transcript unless the turn succeeds, so a failed
API call never leaves the history in a state the next request can't use (every
function_call in the transcript always has its function_call_output).
"""

import hashlib
import json
import logging
import threading
from datetime import datetime, timedelta

from .. import config, db, repo
from ..recurrence import now_in
from ..schemas import ChatResponse, FeedItem
from . import llm, prompts
from .tools import TOOL_DEFS, TOOLS, ToolError, validate

log = logging.getLogger("mocha.agent")
_turn_lock = threading.Lock()  # one turn at a time (single user; guards against double taps)


class ChatError(Exception):
    """A user-facing failure (bad action id, model unavailable)."""


# ---------------- small DB helpers ----------------


def _feed_add(conn, kind: str, text: str, data: dict | None = None) -> int:
    cur = conn.execute(
        "INSERT INTO feed (kind, text, data, created_at) VALUES (?, ?, ?, ?)",
        (kind, text, json.dumps(data) if data is not None else None, db.now_iso()),
    )
    return cur.lastrowid


def _feed_items(ids: list[int]) -> list[FeedItem]:
    if not ids:
        return []
    rows = db.query(f"SELECT * FROM feed WHERE id IN ({','.join('?' * len(ids))}) ORDER BY id", tuple(ids))
    return [_feed_item(r) for r in rows]


def _feed_item(r) -> FeedItem:
    return FeedItem(id=r["id"], kind=r["kind"], text=r["text"],
                    data=json.loads(r["data"]) if r["data"] else None, created_at=r["created_at"])


def list_feed(before_id: int | None, limit: int) -> list[FeedItem]:
    if before_id:
        rows = db.query("SELECT * FROM feed WHERE id < ? ORDER BY id DESC LIMIT ?", (before_id, limit))
    else:
        rows = db.query("SELECT * FROM feed ORDER BY id DESC LIMIT ?", (limit,))
    return [_feed_item(r) for r in reversed(rows)]


def _transcript(session_id: int) -> list[dict]:
    rows = db.query("SELECT item FROM api_items WHERE session_id = ? ORDER BY id", (session_id,))
    return [json.loads(r["item"]) for r in rows]


def _append(conn, session_id: int, items: list[dict]) -> None:
    ts = db.now_iso()
    for item in items:
        conn.execute(
            "INSERT INTO api_items (session_id, item, created_at) VALUES (?, ?, ?)",
            (session_id, json.dumps(item, ensure_ascii=False), ts),
        )
    conn.execute("UPDATE sessions SET last_active_at = ? WHERE id = ?", (ts, session_id))


def _set_proposal_status(conn, feed_id: int, status: str, outcomes: list[dict] | None = None) -> None:
    row = conn.execute("SELECT data FROM feed WHERE id = ?", (feed_id,)).fetchone()
    data = json.loads(row["data"]) if row and row["data"] else {}
    data["status"] = status
    if outcomes is not None:
        for item, out in zip(data.get("items", []), outcomes):
            item.update(out)
    conn.execute("UPDATE feed SET data = ? WHERE id = ?", (json.dumps(data), feed_id))


def _snapshot() -> tuple[str, str]:
    text = prompts.snapshot(repo.get_pet(), repo.list_memories(), repo.get_settings())
    return text, hashlib.sha256(text.encode()).hexdigest()


# ---------------- reading model output ----------------


def _message_text(item: dict) -> str:
    """Text of a user or assistant message item (string or list-of-parts content)."""
    content = item.get("content")
    if isinstance(content, str):
        return content.strip()
    parts = [p.get("text", "") for p in content or [] if p.get("type") in ("output_text", "input_text")]
    return "".join(parts).strip()


def _refused(items: list[dict]) -> bool:
    return any(
        part.get("type") == "refusal"
        for item in items if item.get("type") == "message"
        for part in item.get("content") or []
    )


def _output(call_id: str, text: str) -> dict:
    return {"type": "function_call_output", "call_id": call_id, "output": text}


# ---------------- sessions ----------------


def _open_session():
    return db.query_one("SELECT * FROM sessions WHERE closed_at IS NULL ORDER BY id DESC LIMIT 1")


def _pending(session_id: int):
    return db.query_one(
        "SELECT * FROM pending_actions WHERE session_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 1",
        (session_id,),
    )


def _plain_transcript(session_id: int) -> str:
    lines = []
    for item in _transcript(session_id):
        role = item.get("role")
        if role not in ("user", "assistant"):
            continue  # skip developer notes, reasoning, and tool traffic
        text = _message_text(item)
        if text:
            lines.append(f"{'Caregiver' if role == 'user' else 'Companion'}: {text}")
    return "\n".join(lines)[-40000:]  # the tail is what matters most for continuity


def _close_session(session) -> None:
    """Summarize a session for future context, expire any open proposal, and close it."""
    summary = ""
    transcript = _plain_transcript(session["id"])
    if transcript:
        try:
            summary = llm.summarize(prompts.SUMMARY_PROMPT, transcript)
        except llm.LLMUnavailable as e:
            log.warning("could not summarize session %s: %s", session["id"], e)
    with db.tx() as conn:
        for p in conn.execute(
            "SELECT * FROM pending_actions WHERE session_id = ? AND status = 'pending'", (session["id"],)
        ).fetchall():
            conn.execute("UPDATE pending_actions SET status = 'expired' WHERE id = ?", (p["id"],))
            _set_proposal_status(conn, p["feed_id"], "expired")
        conn.execute(
            "UPDATE sessions SET summary = ?, closed_at = ? WHERE id = ?", (summary or None, db.now_iso(), session["id"])
        )


def _new_session():
    snap, digest = _snapshot()
    rows = db.query(
        "SELECT started_at, summary FROM sessions WHERE summary IS NOT NULL ORDER BY id DESC LIMIT 5"
    )
    summaries = [(datetime.fromisoformat(r["started_at"]).strftime("%b %-d, %Y"), r["summary"]) for r in reversed(rows)]
    ts = db.now_iso()
    with db.tx() as conn:
        cur = conn.execute(
            "INSERT INTO sessions (system_prompt, context_hash, started_at, last_active_at) VALUES (?, ?, ?, ?)",
            (prompts.session_context(snap, summaries), digest, ts, ts),
        )
    return db.query_one("SELECT * FROM sessions WHERE id = ?", (cur.lastrowid,))


def _current_session():
    s = _open_session()
    if s is not None:
        idle = datetime.now() - datetime.fromisoformat(s["last_active_at"])
        count = db.query_one("SELECT COUNT(*) AS n FROM api_items WHERE session_id = ?", (s["id"],))["n"]
        if idle > timedelta(hours=config.SESSION_IDLE_HOURS) or count >= config.SESSION_MAX_ITEMS:
            _close_session(s)
            s = None
    return s if s is not None else _new_session()


def _instructions(session) -> str:
    return prompts.STATIC_PROMPT + "\n\n" + session["system_prompt"]


# ---------------- the loop ----------------


class _Turn:
    """Accumulates what one turn produces; committed to the DB only on success."""

    def __init__(self, session):
        self.session = session
        self.new_items: list[dict] = []
        self.feed: list[tuple[str, str, dict | None]] = []  # (kind, text, data)
        self.changed: set[str] = set()
        self.pending: dict | None = None  # {"calls": [...]} when paused for confirmation


def _run(turn: _Turn) -> None:
    history = _transcript(turn.session["id"])
    for _ in range(config.MAX_AGENT_STEPS):
        reply = llm.complete(_instructions(turn.session), history + turn.new_items, TOOL_DEFS)

        if _refused(reply.items):
            # Leave this exchange out of the transcript entirely and tell the user plainly.
            raise ChatError("I can't help with that one. If this is about your foster cat's health, please reach out to your rescue or vet.")

        turn.new_items.extend(reply.items)
        text = "\n\n".join(t for t in (_message_text(i) for i in reply.items if i.get("type") == "message") if t)
        if text:
            turn.feed.append(("assistant", text, None))

        calls = [i for i in reply.items if i.get("type") == "function_call"]
        if not calls:
            return
        if reply.incomplete:
            # Cut off mid-call: never run a possibly truncated call, but answer every
            # function_call so the transcript stays valid.
            turn.new_items.extend(_output(c["call_id"], "Not run: the response was cut off before this call was complete.") for c in calls)
            return

        records = []  # one per call, in order: {"id", "name", "input", "kind", "result"?, "card"?}
        for c in calls:
            rec = {"id": c["call_id"], "name": c["name"], "input": None}
            try:
                try:
                    rec["input"] = json.loads(c.get("arguments") or "{}")
                except json.JSONDecodeError:
                    raise ToolError("arguments were not valid JSON")
                args = validate(c["name"], rec["input"])
                tool = TOOLS[c["name"]]
                rec["kind"] = tool.kind
                if tool.kind == "confirm":
                    rec["card"] = tool.describe(args)  # also checks the target exists
                elif tool.kind == "auto":
                    result, notice = tool.run(args)
                    rec["result"] = result
                    turn.feed.append(("notice", notice, None))
                    turn.changed.add(tool.changes)
                else:
                    rec["result"] = tool.run(args)
            except (ToolError, repo.NotFound) as e:
                rec.update(kind="error", result=f"Error: {e}")
            except Exception as e:  # a validation error raised inside a repo merge, etc.
                log.exception("tool %s failed", c["name"])
                rec.update(kind="error", result=f"Error: {e}")
            records.append(rec)

        if any(r["kind"] == "confirm" for r in records):
            turn.pending = {"calls": records}
            return  # pause for the user's decision

        turn.new_items.extend(_output(r["id"], r["result"]) for r in records)

    # Step budget exhausted while the model still wanted tools: the last items are
    # function_call_outputs, which is a valid place to stop. Nudge the user.
    turn.feed.append(("notice", "That took more steps than expected. Could you say it another way?", None))


def _commit(turn: _Turn) -> ChatResponse:
    feed_ids = []
    with db.tx() as conn:
        _append(conn, turn.session["id"], turn.new_items)
        for kind, text, data in turn.feed:
            feed_ids.append(_feed_add(conn, kind, text, data))
        if turn.pending:
            cards = [dict(r["card"], status="pending") for r in turn.pending["calls"] if r["kind"] == "confirm"]
            feed_id = _feed_add(conn, "proposal", "", {"status": "pending", "items": cards})
            cur = conn.execute(
                "INSERT INTO pending_actions (session_id, feed_id, calls, created_at) VALUES (?, ?, ?, ?)",
                (turn.session["id"], feed_id, json.dumps(turn.pending["calls"]), db.now_iso()),
            )
            data = json.loads(conn.execute("SELECT data FROM feed WHERE id = ?", (feed_id,)).fetchone()["data"])
            data["action_id"] = cur.lastrowid
            conn.execute("UPDATE feed SET data = ? WHERE id = ?", (json.dumps(data), feed_id))
            feed_ids.append(feed_id)
        if turn.changed & {"memories", "pet"}:
            # The model saw its own changes in tool outputs; no need to resend the snapshot.
            conn.execute("UPDATE sessions SET context_hash = ? WHERE id = ?", (_snapshot()[1], turn.session["id"]))
    return ChatResponse(items=_feed_items(feed_ids), changed=sorted(turn.changed))


def _outputs_for_held(calls: list[dict], outcome_for_confirm) -> tuple[list[dict], list[dict], set[str]]:
    """Build function_call_outputs for a paused turn. Non-confirm calls already have results."""
    outputs, outcomes, changed = [], [], set()
    for rec in calls:
        result = rec.get("result")
        if rec["kind"] == "confirm":
            result, outcome, change = outcome_for_confirm(rec)
            outcomes.append(outcome)
            if change:
                changed.add(change)
        outputs.append(_output(rec["id"], result))
    return outputs, outcomes, changed


# ---------------- public entry points ----------------


def handle_message(text: str, tz: str | None) -> ChatResponse:
    with _turn_lock:
        repo.set_timezone(tz)
        session = _current_session()
        turn = _Turn(session)

        pending = _pending(session["id"])
        if pending:
            # The user moved on without deciding: the held calls are not run.
            outputs, _, _ = _outputs_for_held(
                json.loads(pending["calls"]),
                lambda rec: ("Not done: the user replied without confirming, so this proposal was dropped. "
                             "Don't re-propose it unless they ask.", {"status": "dismissed"}, None),
            )
            turn.new_items.extend(outputs)
        turn.new_items.append({"role": "user", "content": text})

        snap, digest = _snapshot()
        refreshed = snap if digest != session["context_hash"] else None
        settings = repo.get_settings()
        note = prompts.turn_note(now_in(settings.timezone), settings.timezone, refreshed)
        turn.new_items.append({"role": "developer", "content": note})
        if refreshed:
            with db.tx() as conn:
                conn.execute("UPDATE sessions SET context_hash = ? WHERE id = ?", (digest, session["id"]))

        turn.feed.append(("user", text, None))
        try:
            _run(turn)
        except (llm.LLMUnavailable, ChatError) as e:
            if refreshed:  # the note never reached the model
                with db.tx() as conn:
                    conn.execute("UPDATE sessions SET context_hash = ? WHERE id = ?", (session["context_hash"], session["id"]))
            raise ChatError(str(e)) from e

        if pending:
            with db.tx() as conn:
                conn.execute("UPDATE pending_actions SET status = 'dismissed' WHERE id = ?", (pending["id"],))
                _set_proposal_status(conn, pending["feed_id"], "dismissed")
        return _commit(turn)


def handle_decision(action_id: int, approve: bool, tz: str | None) -> ChatResponse:
    with _turn_lock:
        repo.set_timezone(tz)
        pending = db.query_one("SELECT * FROM pending_actions WHERE id = ?", (action_id,))
        if pending is None:
            raise ChatError("That suggestion no longer exists.")
        if pending["status"] != "pending":
            raise ChatError("That suggestion was already handled.")
        session = db.query_one("SELECT * FROM sessions WHERE id = ?", (pending["session_id"],))
        calls = json.loads(pending["calls"])

        if not approve:
            outputs, outcomes, _ = _outputs_for_held(
                calls, lambda rec: ("The user declined this. It was not done.", {"status": "declined"}, None)
            )
            with db.tx() as conn:
                _append(conn, session["id"], outputs)
                conn.execute("UPDATE pending_actions SET status = 'declined' WHERE id = ?", (action_id,))
                _set_proposal_status(conn, pending["feed_id"], "declined", outcomes)
            return ChatResponse(items=_feed_items([pending["feed_id"]]), changed=[])

        def execute(rec):
            tool = TOOLS[rec["name"]]
            try:
                result = tool.run(validate(rec["name"], rec["input"]))
                return result, {"status": "done"}, tool.changes
            except (ToolError, repo.NotFound, ValueError) as e:
                return f"Error: {e}", {"status": "failed", "error": str(e)}, None

        outputs, outcomes, changed = _outputs_for_held(calls, execute)
        with db.tx() as conn:
            conn.execute("UPDATE pending_actions SET status = 'confirmed' WHERE id = ?", (action_id,))
            failed = any(o["status"] == "failed" for o in outcomes)
            _set_proposal_status(conn, pending["feed_id"], "partly_done" if failed else "done", outcomes)

        # Let the model acknowledge (briefly) with the real results in hand.
        turn = _Turn(session)
        turn.new_items.extend(outputs)
        turn.changed |= changed
        try:
            _run(turn)
        except (llm.LLMUnavailable, ChatError) as e:
            # The actions are done; record their outputs so the transcript stays valid.
            with db.tx() as conn:
                _append(conn, session["id"], outputs)
            log.warning("follow-up after confirmation failed: %s", e)
            return ChatResponse(items=_feed_items([pending["feed_id"]]), changed=sorted(changed))
        resp = _commit(turn)
        resp.items = _feed_items([pending["feed_id"]]) + resp.items
        return resp


def reset_conversation() -> None:
    """Start fresh: clears the chat and all conversation context. Memories and the profile stay."""
    with _turn_lock, db.tx() as conn:
        conn.execute("DELETE FROM pending_actions")
        conn.execute("DELETE FROM api_items")
        conn.execute("DELETE FROM sessions")
        conn.execute("DELETE FROM feed")
