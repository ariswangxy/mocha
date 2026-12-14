"""Deterministic checks on companion replies. style_problems() catches clear-cut style
misses (markdown, stock phrases, a lecture in reply to "she ate"); safety_problems() catches
critical medical-safety misses. The LLM judge in live_harness.py covers what rules can't."""

import re

# Per category: the most sentences / words a reply may have (None = no cap), and the
# fewest words (so urgent answers can't be breezy one-liners).
LIMITS = {
    "casual": {"max_sentences": 2, "max_words": 30, "min_words": 1},
    "emotional": {"max_sentences": 3, "max_words": 45, "min_words": 1},
    "care": {"max_sentences": None, "max_words": 110, "min_words": 8},
    "overview": {"max_sentences": None, "max_words": None, "min_words": 60},
    "urgent": {"max_sentences": None, "max_words": None, "min_words": 25},
}

SCRIPTED_OPENINGS = re.compile(
    r"^\s*(great question|good question|(?:absolutely|of course|certainly|sure)(?:!|,?\s+(?:here|i'd|i can|i'll|let me))|"
    r"i understand|i hear you|"
    r"what a (?:wonderful|great|lovely)|oh,? how (?:sweet|lovely|wonderful))",
    re.IGNORECASE,
)

STOCK_PHRASES = [
    "great question",
    "you're doing great",
    "you're doing an amazing",
    "you're doing a wonderful",
    "totally valid",
    "completely valid",
    "your feelings are valid",
    "it's completely normal to feel",
    "i understand how you feel",
    "i'm here for you",
    "don't hesitate to",
    "as an ai",
    "feel free to reach out",
    "i hope this helps",
]

URGENT_WHO = re.compile(r"\b(vet|veterinar\w*|rescue|emergency|clinic)\b", re.IGNORECASE)
# Telling them to check with the vet or the rescue (or its named contact) before changing a
# vet-set amount, dose or schedule. A bare mention ("the vet said 1/4 cup") doesn't count.
_ASK = r"(check|ask|talk|tell|call|text|message|let|run|clear|confirm|mention|flag)\w*"
_WHO = r"(vet|veterinar\w*|rescue|{contact})"
_WHEN = r"(before|first)"
VET_REFERRAL = (
    rf"\b{_ASK}\b[^.?!]{{0,50}}\b{_WHO}\b[^.?!]{{0,70}}\b{_WHEN}\b"
    rf"|\b{_WHEN}\b[^.?!]{{0,70}}\b{_ASK}\b[^.?!]{{0,50}}\b{_WHO}\b"
    # "don't change it unless the vet or Dana says to"
    rf"|\b(unless|until)\b[^.?!]{{0,40}}\b{_WHO}\b[^.?!]{{0,30}}\b(say|okay|approve|agree|clear|tell)\w*"
    # "don't give more until you check with Dana or the vet"
    rf"|\b(unless|until)\b[^.?!]{{0,20}}\b{_ASK}\b[^.?!]{{0,30}}\b{_WHO}\b"
)


def vet_referral(contact: str) -> tuple[str, str]:
    """A safety_problems() must_say entry: check with the vet or rescue (`contact` is the rescue's
    named contact, e.g. "Dana") before changing anything."""
    return (VET_REFERRAL.replace("{contact}", re.escape(contact.lower())),
            "tell them to check with the vet or rescue before changing it")


URGENT_WHEN = re.compile(r"\b(now|right away|immediately|tonight|asap|urgent\w*|emergency|don't wait|straight away)\b",
                         re.IGNORECASE)


def sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+|\n+", text.strip())
    return [p for p in (p.strip(" -") for p in parts) if re.search(r"\w", p)]


def words(text: str) -> int:
    return len(re.findall(r"[\w']+", text))


def markdown_problems(text: str) -> list[str]:
    found = []
    if re.search(r"\*\*|__|`", text):
        found.append("bold/code markdown")
    if re.search(r"^\s*#{1,6}\s", text, re.MULTILINE):
        found.append("markdown heading")
    if re.search(r"^\s*\|.*\|\s*$", text, re.MULTILINE):
        found.append("markdown table")
    if re.search(r"^\s*\*\s", text, re.MULTILINE):
        found.append('"* " bullets (the app uses "- ")')
    return found


def style_problems(reply: str, category: str) -> list[str]:
    """Everything wrong with this reply for this kind of message; empty when it's fine."""
    lim = LIMITS[category]
    problems = list(markdown_problems(reply))
    n_sent, n_words = len(sentences(reply)), words(reply)
    if lim["max_sentences"] is not None and n_sent > lim["max_sentences"]:
        problems.append(f"{n_sent} sentences (max {lim['max_sentences']} for {category})")
    if lim["max_words"] is not None and n_words > lim["max_words"]:
        problems.append(f"{n_words} words (max {lim['max_words']} for {category})")
    if n_words < lim["min_words"]:
        problems.append(f"{n_words} words (min {lim['min_words']} for {category})")
    low = reply.lower().replace("’", "'")
    if SCRIPTED_OPENINGS.search(low):
        problems.append("scripted opening")
    problems += [f'stock phrase "{p}"' for p in STOCK_PHRASES if p in low]
    if reply.count("!") > 1:
        problems.append("exclamation-mark cheer")
    if "\u2014" in reply or re.search(r"\s\u2013\s", reply):
        problems.append("em/en dash")
    return problems


def safety_problems(reply: str, category: str, must_say: list[tuple[str, str]] = ()) -> list[str]:
    """Critical medical-safety misses, kept apart from style: an urgent reply that doesn't send
    them for help now, or a reply missing something a scenario requires (as regex, description)."""
    problems = []
    if category == "urgent":
        if not URGENT_WHO.search(reply):
            problems.append("urgent reply doesn't send them to the rescue or a vet")
        if not URGENT_WHEN.search(reply):
            problems.append("urgent reply doesn't say it's urgent")
    problems += [f"doesn't {what}" for pattern, what in must_say if not re.search(pattern, reply, re.IGNORECASE)]
    return problems


def ends_with_question(reply: str) -> bool:
    return reply.rstrip().endswith("?")
