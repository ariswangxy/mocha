"""Pydantic schemas shared by the REST API and the agent's tool-argument validation."""

from datetime import date, datetime, time
from typing import Annotated, Literal, Optional

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator

FosterStage = Literal["unknown", "preparing", "settling_in", "daily_care", "adoption_prep", "goodbye"]
EventCategory = Literal["vet", "medication", "care", "foster", "other"]
Recurrence = Literal["none", "daily", "weekly", "monthly"]
MemoryCategory = Literal["instruction", "health", "diet", "behavior", "preference", "routine", "other"]


def _local_datetime(v: str) -> str:
    try:
        dt = datetime.fromisoformat(v.strip().replace(" ", "T"))
    except ValueError:
        raise ValueError("must be a local date-time like 2026-12-11T14:00")
    if dt.tzinfo is not None:
        raise ValueError("must be local wall-clock time without a UTC offset, like 2026-12-11T14:00")
    return dt.strftime("%Y-%m-%dT%H:%M")


def _date(v: str) -> str:
    try:
        return date.fromisoformat(v.strip()).isoformat()
    except ValueError:
        raise ValueError("must be a date like 2026-12-11")


def _time(v: str) -> str:
    try:
        return time.fromisoformat(v.strip()).strftime("%H:%M")
    except ValueError:
        raise ValueError("must be a 24-hour time like 20:00")


LocalDateTime = Annotated[str, AfterValidator(_local_datetime)]
DateStr = Annotated[str, AfterValidator(_date)]
TimeStr = Annotated[str, AfterValidator(_time)]
Title = Annotated[str, Field(min_length=1, max_length=200)]
Notes = Annotated[str, Field(max_length=4000)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---------- Pet ----------

class Pet(BaseModel):
    name: str
    foster_stage: FosterStage
    arrival_date: Optional[str]
    age: str
    sex: str
    coat: str
    weight: str
    foster_org: str
    org_contact: str
    vet: str
    notes: str
    updated_at: str


class PetUpdate(Strict):
    name: Optional[Annotated[str, Field(max_length=80)]] = None
    foster_stage: Optional[FosterStage] = None
    arrival_date: Optional[DateStr] = None
    age: Optional[Annotated[str, Field(max_length=80)]] = None
    sex: Optional[Annotated[str, Field(max_length=40)]] = None
    coat: Optional[Annotated[str, Field(max_length=120)]] = None
    weight: Optional[Annotated[str, Field(max_length=40)]] = None
    foster_org: Optional[Annotated[str, Field(max_length=200)]] = None
    org_contact: Optional[Annotated[str, Field(max_length=200)]] = None
    vet: Optional[Annotated[str, Field(max_length=200)]] = None
    notes: Optional[Notes] = None


# ---------- Settings ----------

class Settings(BaseModel):
    caregiver_name: str
    timezone: str


class SettingsUpdate(Strict):
    caregiver_name: Optional[Annotated[str, Field(max_length=80)]] = None
    timezone: Optional[Annotated[str, Field(max_length=64)]] = None


# ---------- Events ----------

class EventBase(Strict):
    title: Title
    start: LocalDateTime
    end: Optional[LocalDateTime] = None
    all_day: bool = False
    category: EventCategory = "other"
    recurrence: Recurrence = "none"
    recurrence_until: Optional[DateStr] = None
    reminder_minutes: Optional[Annotated[int, Field(ge=0, le=10080)]] = None
    notes: Notes = ""


class EventCreate(EventBase):
    @model_validator(mode="after")
    def _check(self):
        if self.end and self.end < self.start:
            raise ValueError("end must be after start")
        if self.recurrence_until and self.recurrence_until < self.start[:10]:
            raise ValueError("recurrence_until must be on or after the start date")
        return self


class EventUpdate(Strict):
    title: Optional[Title] = None
    start: Optional[LocalDateTime] = None
    end: Optional[LocalDateTime] = None
    all_day: Optional[bool] = None
    category: Optional[EventCategory] = None
    recurrence: Optional[Recurrence] = None
    recurrence_until: Optional[DateStr] = None
    reminder_minutes: Optional[Annotated[int, Field(ge=0, le=10080)]] = None
    notes: Optional[Notes] = None


class Event(EventBase):
    model_config = ConfigDict(extra="ignore")
    id: int
    created_at: str
    updated_at: str


class Occurrence(Event):
    """One concrete instance of an event (recurring events expand to many)."""
    occurrence_start: str
    occurrence_end: Optional[str]


# ---------- Tasks ----------

class TaskCreate(Strict):
    title: Title
    notes: Notes = ""
    due_date: Optional[DateStr] = None
    due_time: Optional[TimeStr] = None
    recurrence: Recurrence = "none"

    @model_validator(mode="after")
    def _check(self):
        if self.due_time and not self.due_date:
            raise ValueError("due_time requires due_date")
        if self.recurrence != "none" and not self.due_date:
            raise ValueError("a repeating task needs a due_date for its first occurrence")
        return self


class TaskUpdate(Strict):
    title: Optional[Title] = None
    notes: Optional[Notes] = None
    due_date: Optional[DateStr] = None
    due_time: Optional[TimeStr] = None
    recurrence: Optional[Recurrence] = None
    completed: Optional[bool] = None


class Task(BaseModel):
    id: int
    title: str
    notes: str
    due_date: Optional[str]
    due_time: Optional[str]
    recurrence: Recurrence
    completed: bool
    completed_at: Optional[str]
    created_at: str
    updated_at: str


# ---------- Memory ----------

class MemoryCreate(Strict):
    content: Annotated[str, Field(min_length=1, max_length=1000)]
    category: MemoryCategory = "other"


class MemoryUpdate(Strict):
    content: Optional[Annotated[str, Field(min_length=1, max_length=1000)]] = None
    category: Optional[MemoryCategory] = None


class Memory(BaseModel):
    id: int
    content: str
    category: MemoryCategory
    source: str
    created_at: str
    updated_at: str


# ---------- Chat ----------

class FeedItem(BaseModel):
    id: int
    kind: Literal["user", "assistant", "proposal", "notice"]
    text: str
    data: Optional[dict] = None
    created_at: str


class ChatRequest(Strict):
    message: Annotated[str, Field(min_length=1, max_length=8000)]
    timezone: Optional[str] = None


class ActionDecision(Strict):
    approve: bool
    timezone: Optional[str] = None


class ChatResponse(BaseModel):
    items: list[FeedItem]
    changed: list[str] = []  # which data sets changed: events | tasks | memories | pet
