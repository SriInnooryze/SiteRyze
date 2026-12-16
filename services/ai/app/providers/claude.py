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

from ..models import DraftReply, DraftRequest, RewriteReply, RewriteRequest, Usage
from ..prompt import build_prompt, build_rewrite_prompt
from .fake import clip

DEFAULT_MODEL = "claude-opus-5-5"

# Keys are only known per request, so texts come back as a list of {key, text}.
TEXT_LIST = {
    "type": "array",
    "items": {
        "type": "object",
        "properties": {"key": {"type": "string"}, "text": {"type": "string"}},
        "required": ["key", "text"],
        "additionalProperties": False,
    },
}
REPLY_SCHEMA = {
    "type": "object",
    "properties": {"slots": TEXT_LIST},
    "required": ["slots"],
    "additionalProperties": False,
}
REWRITE_SCHEMA = {
    "type": "object",
    "properties": {"fields": TEXT_LIST, "note": {"type": "string"}},
    "required": ["fields", "note"],
    "additionalProperties": False,
}


def keep(items: list, limits: dict[str, int]) -> dict[str, str]:
    """Only requested keys, whitespace tidied, cut to their length; empty ones dropped."""
    out: dict[str, str] = {}
    for item in items:
        key, value = item.get("key"), " ".join(str(item.get("text", "")).split())
        if key in limits and value:
            out[key] = clip(value, limits[key])
    return out


class ClaudeProvider:
    name = "claude"
    practice = False

    def __init__(self, client: anthropic.Anthropic | None = None):
        self.model = os.environ.get("ANTHROPIC_MODEL", "").strip() or DEFAULT_MODEL
        self.effort = os.environ.get("ANTHROPIC_EFFORT", "").strip() or "low"
        # One minute per request is plenty for a site draft; the SDK retries twice on its own.
        self.client = client or anthropic.Anthropic(timeout=60.0)

    def draft(self, req: DraftRequest) -> DraftReply:
        data, res = self.ask(*build_prompt(req), REPLY_SCHEMA)
        return DraftReply(
            slots=keep(data["slots"], {s.key: s.maxLength for s in req.slots}),
            usage=Usage(inputTokens=res.usage.input_tokens, outputTokens=res.usage.output_tokens),
            provider=self.name,
            model=res.model,
            practice=self.practice,
        )

    def rewrite(self, req: RewriteRequest) -> RewriteReply:
        data, res = self.ask(*build_rewrite_prompt(req), REWRITE_SCHEMA)
        return RewriteReply(
            fields=keep(data["fields"], {f.key: f.maxLength for f in req.fields}),
            note=" ".join(str(data.get("note", "")).split())[:500],
            usage=Usage(inputTokens=res.usage.input_tokens, outputTokens=res.usage.output_tokens),
            provider=self.name,
            model=res.model,
            practice=self.practice,
        )

    def ask(self, system: str, user: str, schema: dict):
        """Sends one request with a fixed reply shape. Returns (parsed JSON, response)."""
        try:
            res = self.client.beta.messages.create(
                model=self.model,
                max_tokens=16000,
                system=system,
                messages=[{"role": "user", "content": user}],
                output_config={"effort": self.effort, "format": {"type": "json_schema", "schema": schema}},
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
            data = json.loads(text)
            if not all(isinstance(data[k], list) for k in schema["required"] if schema["properties"][k] is TEXT_LIST):
                raise TypeError
        except (ValueError, KeyError, TypeError):
            raise HTTPException(502, "The AI writer sent a reply that could not be read.")
        return data, res
