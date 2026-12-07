"""Thin wrapper around the OpenAI Responses API. The API key stays on this server.

Every model call goes through `complete()` / `summarize()`, which tests replace with a
scripted fake. Output items are normalized to plain JSON-able dicts so they can be stored
verbatim and replayed as input on the next request.

Requests are stateless (`store=False`): OpenAI keeps no copy of the conversation; our
SQLite transcript is the source of truth. Reasoning items come back with their encrypted
content so they can be replayed, which lets the model keep its train of thought across
tool calls without server-side storage.
"""

import logging
import os
from dataclasses import dataclass

import openai

from .. import config

log = logging.getLogger("mocha.llm")

_client: openai.OpenAI | None = None


class LLMUnavailable(Exception):
    """The model couldn't be reached or rejected the request; message is safe to show the user."""


@dataclass
class Reply:
    items: list[dict]  # output items exactly as returned (reasoning, messages, function calls)
    incomplete: bool  # cut off before finishing (e.g. hit max_output_tokens)


def _get_client() -> openai.OpenAI:
    global _client
    if _client is None:
        key = os.getenv("OPENAI_API_KEY", "").strip()
        if not key:
            raise LLMUnavailable(
                "Mocha's server has no OpenAI API key yet. Add OPENAI_API_KEY to .env and restart the backend."
            )
        _client = openai.OpenAI(api_key=key, max_retries=2, timeout=120.0)
    return _client


def _reasoning() -> dict:
    if not config.REASONING_EFFORT:
        return {}  # non-reasoning model: send no reasoning options
    return {"reasoning": {"effort": config.REASONING_EFFORT}, "include": ["reasoning.encrypted_content"]}


def _call(**kwargs):
    client = _get_client()
    try:
        resp = client.responses.create(model=config.MODEL, store=False, **_reasoning(), **kwargs)
    except openai.AuthenticationError:
        raise LLMUnavailable("The server's OpenAI API key is invalid. Check OPENAI_API_KEY in .env and restart the backend.")
    except openai.PermissionDeniedError:
        raise LLMUnavailable(f"The server's OpenAI API key doesn't have access to '{config.MODEL}'.")
    except openai.NotFoundError:
        raise LLMUnavailable(f"The model '{config.MODEL}' wasn't found. Check MOCHA_MODEL in .env.")
    except openai.RateLimitError as e:
        if getattr(e, "code", None) == "insufficient_quota":
            raise LLMUnavailable("The OpenAI account behind this key is out of credits. Check billing on platform.openai.com.")
        raise LLMUnavailable("Mocha is getting too many requests right now. Try again in a minute.")
    except openai.BadRequestError as e:
        log.error("Bad request to OpenAI: %s", e.message)
        raise LLMUnavailable("Mocha couldn't process that request. Check the backend logs for details.")
    except openai.APIStatusError as e:
        log.error("OpenAI API error %s: %s", e.status_code, e.message)
        raise LLMUnavailable("Mocha's AI service had a problem. Try again in a moment.")
    except openai.APIConnectionError:
        raise LLMUnavailable("The backend couldn't reach the OpenAI API. Check its internet connection.")
    if resp.error:
        log.error("OpenAI response error: %s", resp.error)
        raise LLMUnavailable("Mocha's AI service had a problem. Try again in a moment.")
    u = resp.usage
    if u:
        log.info(
            "openai %s status=%s in=%s cached=%s out=%s reasoning=%s",
            resp.model, resp.status, u.input_tokens, u.input_tokens_details.cached_tokens,
            u.output_tokens, u.output_tokens_details.reasoning_tokens,
        )
    return resp


def complete(instructions: str, items: list[dict], tools: list[dict]) -> Reply:
    resp = _call(
        instructions=instructions,
        input=items,
        tools=tools,
        parallel_tool_calls=True,
        max_output_tokens=16000,
        prompt_cache_key="mocha-agent",  # same prefix every turn; helps requests hit the prompt cache
    )
    items_out = [item.to_dict(mode="json", exclude_none=True) for item in resp.output]
    incomplete = resp.status == "incomplete"
    if incomplete:
        log.warning("response incomplete: %s", resp.incomplete_details)
    return Reply(items=items_out, incomplete=incomplete)


def summarize(instructions: str, transcript: str) -> str:
    resp = _call(instructions=instructions, input=transcript, max_output_tokens=4000)
    return resp.output_text.strip()
