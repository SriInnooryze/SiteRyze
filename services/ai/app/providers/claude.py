"""Claude (Anthropic) writer. Used when AI_PROVIDER=claude.

Sends the same rules and facts as `prompt.py` and asks for a JSON reply in a
fixed shape (structured output), so the reply always parses. Every slot is
then checked here (only requested keys, trimmed to maxLength) and again by the
Node API, which drops anything that breaks the fact rules.

Settings (services/ai/.env):
  ANTHROPIC_API_KEY   the key; or sign in once with `ant auth login`
  ANTHROPIC_MODEL     optional, default claude-opus-5-5
  ANTHROPIC_EFFORT    optional, default low (short website text needs little thinking)
"""

import json
import os

import anthropic
from fastapi import HTTPException

from ..models import DraftReply, DraftRequest, Usage
from ..prompt import build_prompt
from .fake import clip

DEFAULT_MODEL = "claude-opus-5-5"

# The reply shape. Slot keys are only known per request, so slots come back as a list.
REPLY_SCHEMA = {
    "type": "object",
    "properties": {
        "slots": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"key": {"type": "string"}, "text": {"type": "string"}},
                "required": ["key", "text"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["slots"],
    "additionalProperties": False,
}


class ClaudeProvider:
    name = "claude"
    practice = False

    def __init__(self, client: anthropic.Anthropic | None = None):
        self.model = os.environ.get("ANTHROPIC_MODEL", "").strip() or DEFAULT_MODEL
        self.effort = os.environ.get("ANTHROPIC_EFFORT", "").strip() or "low"
        # One minute per request is plenty for a site draft; the SDK retries twice on its own.
        self.client = client or anthropic.Anthropic(timeout=60.0)

    def draft(self, req: DraftRequest) -> DraftReply:
        system, user = build_prompt(req)
        try:
            res = self.client.beta.messages.create(
                model=self.model,
                max_tokens=16000,
                system=system,
                messages=[{"role": "user", "content": user}],
                output_config={"effort": self.effort, "format": {"type": "json_schema", "schema": REPLY_SCHEMA}},
                # If a safety check declines the request, the API retries it on a suitable model.
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
            )
        except anthropic.AuthenticationError:
            raise HTTPException(503, "The AI key is missing or wrong. Check ANTHROPIC_API_KEY in services/ai/.env.")
        except anthropic.RateLimitError:
            raise HTTPException(503, "The AI writer is busy. Try again in a minute.")
        except (anthropic.APIConnectionError, anthropic.APITimeoutError):
            raise HTTPException(503, "Could not reach the AI writer. Check the internet connection.")
        except anthropic.APIStatusError as e:
            raise HTTPException(502, f"The AI writer failed ({e.status_code}).")

        if res.stop_reason == "refusal":
            raise HTTPException(502, "The AI writer declined this request. Edit the answers and try again.")
        if res.stop_reason == "max_tokens":
            raise HTTPException(502, "The draft was too long to finish. Try fewer pages.")

        text = next((b.text for b in res.content if b.type == "text"), "")
        try:
            items = json.loads(text)["slots"]
        except (ValueError, KeyError, TypeError):
            raise HTTPException(502, "The AI writer sent a reply that could not be read.")

        limits = {s.key: s.maxLength for s in req.slots}
        out: dict[str, str] = {}
        for item in items:
            key, value = item.get("key"), " ".join(str(item.get("text", "")).split())
            if key in limits and value:
                out[key] = clip(value, limits[key])

        return DraftReply(
            slots=out,
            usage=Usage(inputTokens=res.usage.input_tokens, outputTokens=res.usage.output_tokens),
            provider=self.name,
            model=res.model,
            practice=self.practice,
        )
