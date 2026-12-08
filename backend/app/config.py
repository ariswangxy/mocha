"""Runtime settings, read once from the environment (and an optional .env file)."""

import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent  # backend/
load_dotenv(ROOT.parent / ".env")  # repo-root .env
load_dotenv(ROOT / ".env")  # backend/.env (optional override)

# The API key itself (OPENAI_API_KEY) is read in agent/llm.py; it never leaves this server.
# A cost-efficient model with native function calling; any Responses-API model works.
MODEL = os.getenv("MOCHA_MODEL", "gpt-5.4-mini").strip()
# Reasoning effort for reasoning models: none | minimal | low | medium | high.
# Leave empty for non-reasoning models (e.g. gpt-4.1-mini).
REASONING_EFFORT = os.getenv("MOCHA_REASONING_EFFORT", "low").strip()

# Running as a Vercel Function (Vercel sets VERCEL=1 in every deployment).
ON_VERCEL = bool(os.getenv("VERCEL"))

# Postgres (Neon via the Vercel Marketplace) when set; otherwise a local SQLite file.
DATABASE_URL = (os.getenv("DATABASE_URL") or os.getenv("POSTGRES_URL") or "").strip()
DB_PATH = Path(os.getenv("MOCHA_DB_PATH", str(ROOT / "mocha.db")))

# A conversation session rotates (and is summarized) after this much inactivity
# or once its transcript grows past this many items (messages, reasoning, tool calls).
SESSION_IDLE_HOURS = float(os.getenv("MOCHA_SESSION_IDLE_HOURS", "6"))
SESSION_MAX_ITEMS = int(os.getenv("MOCHA_SESSION_MAX_ITEMS", "150"))

# Upper bound on model calls for one user turn (tool round-trips).
MAX_AGENT_STEPS = 8

# ---------- accounts ----------

# Sign-up needs this code when it is set. On Vercel, sign-up stays closed until it is set,
# so a public deployment never lets strangers create accounts (and spend OpenAI credit).
SIGNUP_CODE = os.getenv("MOCHA_SIGNUP_CODE", "").strip()
TOKEN_DAYS = int(os.getenv("MOCHA_TOKEN_DAYS", "180"))

# Demo mode: a "Try the demo" button that creates a throwaway account with a sample cat,
# no sign-up needed (for portfolio visitors). Demo accounts are deleted after DEMO_HOURS.
DEMO_ENABLED = os.getenv("MOCHA_DEMO", "off").strip().lower() in ("on", "1", "true", "yes")
DEMO_HOURS = int(os.getenv("MOCHA_DEMO_HOURS", "24"))
DEMO_CHAT_LIMIT = int(os.getenv("MOCHA_DEMO_CHAT_LIMIT", "15"))  # model turns per demo account
DEMO_PER_HOUR = int(os.getenv("MOCHA_DEMO_PER_HOUR", "10"))  # new demo accounts per IP

# ---------- rate limits (0 turns a limit off) ----------

CHAT_PER_10MIN = int(os.getenv("MOCHA_CHAT_PER_10MIN", "20"))  # model turns per user
CHAT_PER_DAY = int(os.getenv("MOCHA_CHAT_PER_DAY", "200"))  # model turns per user
GLOBAL_CHAT_PER_DAY = int(os.getenv("MOCHA_GLOBAL_CHAT_PER_DAY", "1000"))  # all users together
API_PER_MINUTE = int(os.getenv("MOCHA_API_PER_MINUTE", "120"))  # any signed-in request, per user
LOGIN_PER_15MIN = int(os.getenv("MOCHA_LOGIN_PER_15MIN", "10"))  # per IP and per username
SIGNUP_PER_HOUR = int(os.getenv("MOCHA_SIGNUP_PER_HOUR", "5"))  # per IP
