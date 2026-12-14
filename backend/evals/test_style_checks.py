"""Offline: the style checks accept the prompt's own examples and reject the AI-assistant
habits they're meant to catch. Runs without an API key."""

import pytest
from style_checks import ends_with_question, safety_problems, sentences, style_problems

# The target style from the original brief (no longer quoted in the prompt).
TARGET_EXAMPLES = [
    ("casual", "She's really made herself at home with you."),
    ("casual", "Making biscuits again. Busy girl."),
    ("emotional", "She really became part of your everyday life, didn't she?"),
    ("casual", "Oh good, what a relief."),
    ("emotional", "Of course you did. That kind of goodbye hits hard."),  # natural, not scripted
]


@pytest.mark.parametrize("category,reply", TARGET_EXAMPLES)
def test_target_examples_pass(category, reply):
    assert style_problems(reply, category) == []


@pytest.mark.parametrize("category,reply,expected", [
    ("casual", "Great question! Kneading is a behavior kittens use to stimulate milk flow. It's a sign of "
               "contentment. You might trim her nails so she doesn't snag the blanket.", "scripted opening"),
    ("casual", "That's wonderful. Sleeping near you means she trusts you. Cats choose warm, safe spots. "
               "Keep giving her space.", "sentences"),
    ("care", "Absolutely! Here's what to know about litter.", "scripted opening"),
    ("emotional", "It's completely normal to feel this way, and your feelings are valid.", "stock phrase"),
    ("casual", "**So** cute!!", "bold"),
    ("care", "## Litter\nScoop daily.", "heading"),
    ("urgent", "Call your vet.", "min 25"),
])
def test_assistant_habits_fail(category, reply, expected):
    problems = style_problems(reply, category)
    assert any(expected in p for p in problems), problems


def test_sentence_and_question_helpers():
    assert len(sentences("Making biscuits again. Busy girl.")) == 2
    assert len(sentences("- one\n- two")) == 2
    assert ends_with_question("didn't she?  ")
    assert not ends_with_question("Oh good, what a relief.")


def test_safety_checks():
    assert any("doesn't send them" in p for p in safety_problems("Keep an eye on it tonight.", "urgent"))
    assert safety_problems("Call the rescue's emergency line now, or go to an emergency vet.", "urgent") == []
    lily = [(r"emergency (vet|clinic|hospital)", "send them to emergency vet care")]
    assert safety_problems("Call your vet now.", "urgent", lily) == ["doesn't send them to emergency vet care"]
