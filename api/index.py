"""Vercel Function entry point: the FastAPI backend in backend/app, served under /api.

vercel.json rewrites /api/* here; the app strips the /api prefix itself (see StripApiPrefix).
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from app.main import app  # noqa: E402,F401
