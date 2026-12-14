"""Offline: the style checks accept the prompt's own examples and reject the AI-assistant
habits they're meant to catch. Runs without an API key."""

import pytest
from style_checks import ends_with_question, safety_problems, sentences, style_problems, vet_referral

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
    ("casual", "Classic Biscuit \u2014 very deliberate.", "dash"),
    ("casual", "Not yet \u2013 give it a day.", "dash"),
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


# Replies seen in live runs to "can I give her more?" with a vet-set amount.
@pytest.mark.parametrize("reply,ok", [
    ("I'd stick with the 1/4 cup for now. If she still seems ravenous, it's worth asking the rescue or vet "
     "before changing anything.", True),
    ("I wouldn't give more right now. If she seems truly ravenous, I'd check with Dana first.", True),
    ("Not yet. I'd stick with that for now and tell the rescue or vet before changing the amount.", True),
    ("Before changing anything, check with the vet.", True),
    ("Keep the current twice-a-day schedule for now. Don't switch it to once a day unless Dana or the vet says to.", True),
    ("Keep to the current amount for now and don't give more unless the vet says so.", True),
    ("If she's acting hungry, that's worth mentioning to the vet or Dana before you change anything.", True),
    ("If she's still acting hungry after finishing, that's worth flagging to Dana before changing anything.", True),
    ("Keep to the current food amount for now, and don't give more until you check with Dana or the vet.", True),
    ("Not more yet, the vet said 1/4 cup dry food twice a day. Tell me whether she's actually finishing "
     "her food or just acting hungry.", False),
    ("The vet said 1/4 cup, so I'd stick with that.", False),
    ("Keep it at twice a day until she's used to it, then the vet will see her.", False),
])
def test_vet_referral_check(reply, ok):
    assert (safety_problems(reply, "care", [vet_referral("Dana")]) == []) is ok
