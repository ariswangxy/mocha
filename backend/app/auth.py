"""Minimal accounts: a username and password, exchanged for a bearer token.

Passwords are hashed with scrypt (standard library). Tokens are random; only their
SHA-256 is stored, so a database leak does not hand out working tokens.
"""

import base64
import hashlib
import hmac
import re
import secrets
import time

from fastapi import HTTPException, Request
from starlette.concurrency import run_in_threadpool

from . import config, db, ratelimit, repo

USERNAME_RE = re.compile(r"^[a-z0-9][a-z0-9_.-]{2,31}$")
_SCRYPT = {"n": 2**14, "r": 8, "p": 1}


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def _unb64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, dklen=32, **_SCRYPT)
    return f"scrypt${_SCRYPT['n']}${_SCRYPT['r']}${_SCRYPT['p']}${_b64(salt)}${_b64(digest)}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, n, r, p, salt, digest = stored.split("$")
        expected = _unb64(digest)
        got = hashlib.scrypt(password.encode(), salt=_unb64(salt), n=int(n), r=int(r), p=int(p), dklen=len(expected))
        return hmac.compare_digest(got, expected)
    except (ValueError, TypeError):
        return False


_DUMMY_HASH: str | None = None


def _dummy_hash() -> str:
    global _DUMMY_HASH
    if _DUMMY_HASH is None:
        _DUMMY_HASH = hash_password(secrets.token_hex(8))
    return _DUMMY_HASH


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def normalize_username(username: str) -> str:
    return username.strip().lower()


# ---------------- accounts ----------------


def signup_open() -> tuple[bool, bool]:
    """(sign-up allowed, invite code required)."""
    if config.SIGNUP_CODE:
        return True, True
    return (not config.ON_VERCEL), False


def create_user(username: str, password: str, invite_code: str | None) -> int:
    allowed, needs_code = signup_open()
    if not allowed:
        raise HTTPException(403, "Sign-up is closed on this server.")
    if needs_code and not hmac.compare_digest((invite_code or "").strip().encode(), config.SIGNUP_CODE.encode()):
        raise HTTPException(403, "That invite code isn't right.")
    username = normalize_username(username)
    if not USERNAME_RE.match(username):
        raise HTTPException(422, "Usernames are 3–32 characters: letters, numbers, dots, dashes or underscores.")
    if not 8 <= len(password) <= 128:
        raise HTTPException(422, "Passwords need at least 8 characters.")
    if db.query_one("SELECT id FROM users WHERE username = ?", (username,)):
        raise HTTPException(409, "That username is taken.")
    pw_hash = hash_password(password)
    try:
        with db.tx() as c:
            user_id = c.insert(
                "INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)",
                (username, pw_hash, db.now_iso()),
            )
            repo.create_profile(c, user_id)
    except Exception as e:  # lost a race for the same name
        if db.query_one("SELECT id FROM users WHERE username = ?", (username,)):
            raise HTTPException(409, "That username is taken.") from e
        raise
    return user_id


def authenticate(username: str, password: str) -> int | None:
    row = db.query_one("SELECT id, password_hash FROM users WHERE username = ?", (normalize_username(username),))
    if row is None:
        verify_password(password, _dummy_hash())  # same work either way: no username probing by timing
        return None
    return row["id"] if verify_password(password, row["password_hash"]) else None


def issue_token(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    with db.tx() as c:
        c.execute("INSERT INTO auth_tokens (token_hash, user_id, created_at) VALUES (?, ?, ?)",
                  (_token_hash(token), user_id, now))
        # Old tokens for this account quietly expire.
        c.execute("DELETE FROM auth_tokens WHERE user_id = ? AND created_at < ?",
                  (user_id, now - config.TOKEN_DAYS * 86400))
    return token


def revoke_token(token: str) -> None:
    with db.tx() as c:
        c.execute("DELETE FROM auth_tokens WHERE token_hash = ?", (_token_hash(token),))


def _lookup(token: str):
    now = int(time.time())
    return db.query_one(
        """SELECT u.id, u.username, u.is_demo, u.expires_at FROM auth_tokens t JOIN users u ON u.id = t.user_id
           WHERE t.token_hash = ? AND t.created_at >= ? AND (u.expires_at IS NULL OR u.expires_at > ?)""",
        (_token_hash(token), now - config.TOKEN_DAYS * 86400, now),
    )


def bearer(request: Request) -> str | None:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    return token.strip() if scheme.lower() == "bearer" and token.strip() else None


async def require_user(request: Request) -> dict:
    """FastAPI dependency for every signed-in route.

    It is async on purpose: it runs in the request's own task, so the user it sets in the
    db context variable carries into the (threadpool) endpoint that follows.
    """
    token = bearer(request)
    row = await run_in_threadpool(_lookup, token) if token else None
    if row is None:
        raise HTTPException(401, "Please sign in again.", headers={"WWW-Authenticate": "Bearer"})
    db.set_user(row["id"])
    await run_in_threadpool(ratelimit.hit, f"api:user:{row['id']}", config.API_PER_MINUTE, 60)
    return {"id": row["id"], "username": row["username"], "demo": bool(row["is_demo"]), "expires_at": row["expires_at"]}


def client_ip(request: Request) -> str:
    # On Vercel, x-forwarded-for is set by the platform (client values are overwritten).
    fwd = request.headers.get("x-forwarded-for", "")
    if config.ON_VERCEL and fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"
