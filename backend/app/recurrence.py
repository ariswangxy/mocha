"""Recurrence math for events and tasks. Times are local wall-clock, so DST never shifts them."""

from datetime import date, datetime, timedelta
from typing import Iterator

from dateutil.relativedelta import relativedelta

FMT = "%Y-%m-%dT%H:%M"
_STEP = {"daily": relativedelta(days=1), "weekly": relativedelta(weeks=1), "monthly": relativedelta(months=1)}


def nth(start: datetime, recurrence: str, n: int) -> datetime:
    """The n-th occurrence, computed from the original start so monthly dates don't drift
    (Jan 31 -> Feb 28 -> Mar 31, not Mar 28)."""
    return start + _STEP[recurrence] * n


def occurrences(
    start: str, end: str | None, recurrence: str, until: str | None, range_start: date, range_end: date
) -> Iterator[tuple[str, str | None]]:
    """Yield (start, end) for each occurrence whose start date is within [range_start, range_end]."""
    s = datetime.strptime(start, FMT)
    duration = (datetime.strptime(end, FMT) - s) if end else None
    last = range_end
    if until:
        last = min(last, date.fromisoformat(until))

    def emit(dt: datetime):
        return dt.strftime(FMT), (dt + duration).strftime(FMT) if duration is not None else None

    if recurrence == "none":
        if range_start <= s.date() <= last:
            yield emit(s)
        return

    # Jump close to the range start instead of iterating from the beginning of time.
    n = 0
    if s.date() < range_start:
        gap_days = (range_start - s.date()).days
        n = {"daily": gap_days, "weekly": gap_days // 7, "monthly": gap_days // 31}[recurrence]
        n = max(n - 1, 0)
    for _ in range(1000):
        dt = nth(s, recurrence, n)
        if dt.date() > last:
            return
        if dt.date() >= range_start:
            yield emit(dt)
        n += 1


def next_due(due_date: str, recurrence: str, after: date) -> str:
    """Next due date for a repeating task, strictly after `after` and after the current due date."""
    d = date.fromisoformat(due_date)
    origin = datetime(d.year, d.month, d.day)
    n = 1
    while True:
        cand = nth(origin, recurrence, n).date()
        if cand > after and cand > d:
            return cand.isoformat()
        n += 1


def today_in(tz: str) -> date:
    try:
        from zoneinfo import ZoneInfo

        return datetime.now(ZoneInfo(tz)).date()
    except Exception:
        return date.today()


def now_in(tz: str) -> datetime:
    try:
        from zoneinfo import ZoneInfo

        return datetime.now(ZoneInfo(tz)).replace(tzinfo=None)
    except Exception:
        return datetime.now()


def add_days(d: date, days: int) -> date:
    return d + timedelta(days=days)
