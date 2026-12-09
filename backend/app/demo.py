"""Demo accounts: one tap, no sign-up, a sample foster cat already settled in.

Each visitor gets their own throwaway account (so nobody sees anyone else's chat), seeded
with a few days of realistic data relative to their local date. Demo accounts have a
small chat allowance and are deleted after config.DEMO_HOURS.
"""

import secrets
import time
from datetime import timedelta

from . import auth, config, db, repo
from .schemas import EventCreate, MemoryCreate, PetUpdate, SettingsUpdate, TaskCreate

WELCOME = (
    "Hi! This is a demo of Mocha. Meet your sample foster kitten, also called Mocha. She arrived three days "
    "ago and is still finding her feet.\n\n"
    "Ask me anything you'd ask on a first foster, like whether her hiding is normal, or tell me "
    "something to remember. When a reminder or task would help, I'll suggest it, and nothing is "
    "added to your calendar until you confirm."
)


def purge_expired() -> int:
    """Delete demo accounts past their time (their data goes with them)."""
    with db.tx() as c:
        return c.execute("DELETE FROM users WHERE is_demo = 1 AND expires_at < ?", (int(time.time()),)).rowcount


def create_demo_account(timezone: str | None) -> tuple[str, str]:
    """Make a fresh demo account and return (token, username)."""
    purge_expired()
    username = f"demo-{secrets.token_hex(4)}"
    expires = int(time.time()) + config.DEMO_HOURS * 3600
    with db.tx() as c:
        user_id = c.insert(
            "INSERT INTO users (username, password_hash, created_at, is_demo, expires_at) VALUES (?, ?, ?, 1, ?)",
            # No password works for a demo account: the hash is of a random secret nobody keeps.
            (username, auth.hash_password(secrets.token_urlsafe(24)), db.now_iso(), expires),
        )
        repo.create_profile(c, user_id)
    with db.as_user(user_id):
        _seed(timezone)
    return auth.issue_token(user_id), username


def _seed(timezone: str | None) -> None:
    if timezone:
        repo.set_timezone(timezone)
    today = repo.today()
    d = lambda n: (today + timedelta(days=n)).isoformat()  # noqa: E731

    repo.update_pet(PetUpdate(
        name="Mocha", foster_stage="settling_in", arrival_date=d(-3), age="About 4 months",
        sex="Female", coat="Brown tabby", weight="1.8 kg", foster_org="Sample rescue (demo)",
        org_contact="Foster coordinator, weekdays 9–5", vet="Rescue's partner clinic (demo)",
    ))
    repo.update_settings(SettingsUpdate(caregiver_name="Alex"))

    for content, category in [
        ("Rescue: wet kitten food 3 times a day, about 1/4 cup each. No free-feeding.", "instruction"),
        ("Vet: dewormer dose on day 7, then a recheck at the vet visit.", "instruction"),
        ("Hides under the bed most of the day; comes out in the evening for the feather wand.", "behavior"),
        ("Loves chin scratches. Doesn't like being picked up yet.", "preference"),
    ]:
        repo.create_memory(MemoryCreate(content=content, category=category), source="user")

    for ev in [
        EventCreate(title="Vet check-up", start=f"{d(5)}T11:30", end=f"{d(5)}T12:15", category="vet",
                    reminder_minutes=60, notes="Bring the rescue's records and a stool sample."),
        EventCreate(title="Weekly update to the rescue", start=f"{d(1)}T17:00", category="foster",
                    recurrence="weekly", reminder_minutes=30, notes="A few photos and how she's eating."),
        EventCreate(title="Quiet play session", start=f"{d(0)}T19:30", end=f"{d(0)}T19:45", category="care",
                    recurrence="daily"),
    ]:
        repo.create_event(ev)

    for t in [
        TaskCreate(title="Scoop the litter box", due_date=d(0), recurrence="daily"),
        TaskCreate(title="Weigh Mocha and note it for the rescue", due_date=d(1), due_time="18:00"),
        TaskCreate(title="Buy more wet kitten food", due_date=d(2)),
    ]:
        repo.create_task(t)
    done = repo.create_task(TaskCreate(title="Set up a quiet room with a hiding spot"))
    repo.complete_task(done.id)

    with db.tx() as c:
        c.insert("INSERT INTO feed (user_id, kind, text, data, created_at) VALUES (?, 'assistant', ?, NULL, ?)",
                 (db.uid(), WELCOME, db.now_iso()))
