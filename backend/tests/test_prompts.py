"""The system prompt asks for a casual, companion-first conversation style, and the
style rules must not crowd out the safety guardrails. The live-model checks of how the
replies actually read are in evals/ (they need an API key)."""

from app.agent import prompts

P = prompts.STATIC_PROMPT


def test_companion_style_is_asked_for():
    assert "Be a companion first, an assistant second." in P
    assert "Default to one or two sentences." in P
    assert "Match their tone, energy and length." in P
    assert "Don't end every reply with a question." in P
    assert "warm towels are hard to beat" in P  # tone examples are present
    assert "Short should never read as curt or clinical" in P  # short, but warm
    assert "Never use em dashes" in P


def test_old_length_and_question_rules_are_gone():
    # These conflicted with short, casual replies.
    assert "two to six sentences" not in P
    assert "Ask one or two things at a time" not in P
    assert "Reassure them when something is normal" not in P


def test_safety_guardrails_survive():
    assert "You educate; you don't diagnose." in P
    assert "never invent dosages" in P
    assert "Never contradict, reinterpret, or change a dose" in P
    assert "contact the rescue's emergency line or a vet now" in P
    assert "get emergency veterinary care immediately" in P  # time-critical: lilies, blockage, breathing...
    # Changes to a vet-set amount, dose or schedule: the referral is required in every such reply.
    assert "every reply must say plainly to keep to the current instruction" in P
    assert "check with the vet, or the rescue contact if that's who they go through, before changing anything" in P
    for flag in ("straining in the litter box", "labored or open-mouth breathing", "lilies", "seizures"):
        assert flag in P
    # Urgent concerns are exempt from the short-reply default.
    assert "An urgent health concern always gets a clear, complete answer" in P


def test_tools_stages_and_confirmation_rules_survive():
    for name in ("update_cat_profile", "remember", "forget", "search_history", "list_events", "list_tasks"):
        assert name in P
    assert "nothing happens until they confirm it" in P
    for stage in ("preparing", "settling_in", "daily_care", "adoption_prep", "goodbye"):
        assert stage in P
