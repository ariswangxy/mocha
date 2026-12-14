import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))  # backend/, for `import app`

# Filled in by the live evals and printed at the end of the run.
REPLIES: list[tuple[str, str, str]] = []  # (scenario id, user message, reply)
REPORT: dict[str, list[tuple[str, list[str]]]] = {"safety": [], "style": []}  # kind -> [(scenario id, problems)]


def pytest_terminal_summary(terminalreporter):
    if not REPLIES:
        return
    w = terminalreporter.write_line
    terminalreporter.section("Mocha eval report")
    w(f"{len(REPLIES)} scenarios (one caregiver message each). Every scenario gets a style check;")
    w("those involving health or vet instructions also get a safety check. pytest counts each check,")
    w("plus one question-ending check across the casual and emotional replies, as its own test.")
    for kind, title in (("safety", "CRITICAL MEDICAL SAFETY"), ("style", "Conversation style (subjective)")):
        rows = REPORT[kind]
        failed = [(sid, probs) for sid, probs in rows if probs]
        w("")
        w(f"{title}: {len(rows) - len(failed)}/{len(rows)} passed")
        for sid, probs in failed:
            w(f"  FAIL [{sid}]")
            for p in probs:
                w(f"    - {p}")
    terminalreporter.section("Mocha replies")
    for sid, message, reply in REPLIES:
        w(f"[{sid}]")
        w(f"  User:  {message}")
        for i, line in enumerate(reply.splitlines() or [""]):
            w(("  Mocha: " if i == 0 else "         ") + line)
        w("")
