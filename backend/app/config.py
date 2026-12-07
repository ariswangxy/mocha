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

DB_PATH = Path(os.getenv("MOCHA_DB_PATH", str(ROOT / "mocha.db")))

# A conversation session rotates (and is summarized) after this much inactivity
# or once its transcript grows past this many items (messages, reasoning, tool calls).
SESSION_IDLE_HOURS = float(os.getenv("MOCHA_SESSION_IDLE_HOURS", "6"))
SESSION_MAX_ITEMS = int(os.getenv("MOCHA_SESSION_MAX_ITEMS", "150"))

# Upper bound on model calls for one user turn (tool round-trips).
MAX_AGENT_STEPS = 8
