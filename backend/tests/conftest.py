import copy
import json
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import db  # noqa: E402
from app.agent import llm  # noqa: E402


@pytest.fixture(autouse=True)
def fresh_db(tmp_path):
    db.reset_for_tests(tmp_path / "test.db")
    yield


@pytest.fixture
def client():
    from app.main import app

    with TestClient(app) as c:
        yield c


class FakeModel:
    """Scripted stand-in for the OpenAI Responses API. Each scripted reply is a list of
    output items (see text() and tool() below)."""

    def __init__(self):
        self.script: list[list[dict]] = []
        self.requests: list[dict] = []
        self.summaries: list[str] = []

    def add(self, *items: dict, incomplete: bool = False):
        self.script.append((list(items), incomplete))

    def complete(self, instructions, items, tools):
        self.requests.append({"instructions": instructions, "input": copy.deepcopy(items), "tools": tools})
        if not self.script:
            raise AssertionError("model called more times than scripted")
        out, incomplete = self.script.pop(0)
        # Real replies from reasoning models start with an encrypted reasoning item that
        # must be replayed verbatim on the next request.
        n = len(self.requests)
        out = [{"type": "reasoning", "id": f"rs_{n}", "summary": [], "encrypted_content": f"enc{n}"}] + out
        return llm.Reply(items=out, incomplete=incomplete)

    def summarize(self, instructions, transcript):
        self.summaries.append(transcript)
        return "They talked about the cat."


@pytest.fixture
def model(monkeypatch):
    fake = FakeModel()
    monkeypatch.setattr(llm, "complete", fake.complete)
    monkeypatch.setattr(llm, "summarize", fake.summarize)
    return fake


_n = [0]


def text(t: str) -> dict:
    _n[0] += 1
    return {"type": "message", "id": f"msg_{_n[0]}", "role": "assistant", "status": "completed",
            "content": [{"type": "output_text", "text": t, "annotations": []}]}


def refusal(t: str) -> dict:
    _n[0] += 1
    return {"type": "message", "id": f"msg_{_n[0]}", "role": "assistant", "status": "completed",
            "content": [{"type": "refusal", "refusal": t}]}


def tool(tool_name: str, _raw: str | None = None, **inp) -> dict:
    _n[0] += 1
    return {"type": "function_call", "id": f"fc_{_n[0]}", "call_id": f"call_{_n[0]}", "name": tool_name,
            "arguments": _raw if _raw is not None else json.dumps(inp), "status": "completed"}
