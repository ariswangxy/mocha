"""Fixed-window rate limits kept in the database, so they hold across serverless instances."""

import random
import time

from fastapi import HTTPException

from . import db


def hit(key: str, limit: int, window_seconds: int, message: str = "Too many requests. Please wait a moment.") -> None:
    """Count one request against `key`; raise 429 once `limit` is passed in this window."""
    if limit <= 0:
        return
    now = int(time.time())
    start = now - now % window_seconds
    with db.tx() as c:
        hits = c.execute(
            """INSERT INTO rate_limits (key, window_start, hits) VALUES (?, ?, 1)
               ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_limits.hits + 1
               RETURNING hits""",
            (key, start),
        ).fetchone()["hits"]
        if random.random() < 0.02:  # now and then, drop windows nobody will look at again
            c.execute("DELETE FROM rate_limits WHERE window_start < ?", (now - 2 * 86400,))
    if hits > limit:
        raise HTTPException(429, message, headers={"Retry-After": str(start + window_seconds - now)})
