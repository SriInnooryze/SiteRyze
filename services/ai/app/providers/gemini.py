"""Google Gemini writer. Used when AI_PROVIDER=gemini.

Sends the same rules and facts as `prompt.py` and asks for JSON in a fixed
shape, so the reply always parses. Every slot is then checked here (only
requested keys, trimmed to maxLength) and again by the Node API, which drops
anything that breaks the fact rules. Uses Python's own HTTP client, so no
extra package is needed.

Settings (services/ai/.env, or the service's Environment on Render):
  GEMINI_API_KEY   a key from Google AI Studio (aistudio.google.com/apikey)
  GEMINI_MODEL     optional, default gemini-flash-lite-latest (Google's alias for
                   its newest Flash-Lite model: quick, and the most free requests a
                   day). gemini-flash-latest writes a little better but can be slow.

Note: on Google's free tier, Google may use what is sent to improve its
products. Switch to a paid Google project, or another provider, before real
customers' details go through it.
"""

import json
import os
import urllib.error
import urllib.request
from typing import Callable

from fastapi import HTTPException

from ..models import DraftReply, DraftRequest, RewriteReply, RewriteRequest, Usage
from ..prompt import build_prompt, build_rewrite_prompt
from .fake import keep

DEFAULT_MODEL = "gemini-flash-lite-latest"
API_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

# Gemini's reply shape (an OpenAPI-style schema). Keys are only known per request,
# so texts come back as a list of {key, text}.
TEXT_LIST = {
    "type": "ARRAY",
    "items": {
        "type": "OBJECT",
        "properties": {"key": {"type": "STRING"}, "text": {"type": "STRING"}},
        "required": ["key", "text"],
    },
}
REPLY_SCHEMA = {"type": "OBJECT", "properties": {"slots": TEXT_LIST}, "required": ["slots"]}
REWRITE_SCHEMA = {
    "type": "OBJECT",
    "properties": {"fields": TEXT_LIST, "note": {"type": "STRING"}},
    "required": ["fields", "note"],
}

# (url, body, headers) -> (HTTP status, parsed JSON). Swapped for a stub in tests.
Send = Callable[[str, dict, dict], tuple[int, dict]]


def send_http(url: str, body: dict, headers: dict) -> tuple[int, dict]:
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers=headers, method="POST")
    try:
        # Under the Node API's 90-second wait, so a slow reply ends here with a clear message.
        with urllib.request.urlopen(req, timeout=80) as res:
            return res.status, json.loads(res.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except ValueError:
            return e.code, {}
    except TimeoutError:
        raise HTTPException(504, "The AI writer took too long. Try again, or with fewer services.")
    except urllib.error.URLError as e:
        if isinstance(e.reason, TimeoutError):
            raise HTTPException(504, "The AI writer took too long. Try again, or with fewer services.")
        raise HTTPException(503, "Could not reach the AI writer. Check the internet connection.")


class GeminiProvider:
    name = "gemini"
    practice = False

    def __init__(self, send: Send | None = None):
        self.model = os.environ.get("GEMINI_MODEL", "").strip() or DEFAULT_MODEL
        self.key = os.environ.get("GEMINI_API_KEY", "").strip()
        self.send = send or send_http

    def draft(self, req: DraftRequest) -> DraftReply:
        data, usage, model = self.ask(*build_prompt(req), REPLY_SCHEMA)
        return DraftReply(
            slots=keep(data["slots"], {s.key: s.maxLength for s in req.slots}),
            usage=usage,
            provider=self.name,
            model=model,
            practice=self.practice,
        )

    def rewrite(self, req: RewriteRequest) -> RewriteReply:
        data, usage, model = self.ask(*build_rewrite_prompt(req), REWRITE_SCHEMA)
        return RewriteReply(
            fields=keep(data["fields"], {f.key: f.maxLength for f in req.fields}),
            note=" ".join(str(data.get("note", "")).split())[:500],
            usage=usage,
            provider=self.name,
            model=model,
            practice=self.practice,
        )

    def ask(self, system: str, user: str, schema: dict) -> tuple[dict, Usage, str]:
        """Sends one request with a fixed reply shape. Returns (parsed JSON, usage, model)."""
        if not self.key:
            raise HTTPException(503, "The AI key is missing. Set GEMINI_API_KEY for the AI service.")
        body = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": user}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "responseSchema": schema,
                "maxOutputTokens": 16000,
            },
        }
        # The key goes in a header, never in the URL, so it stays out of logs.
        headers = {"Content-Type": "application/json", "x-goog-api-key": self.key}
        status, res = self.send(API_URL.format(model=self.model), body, headers)

        if status in (401, 403) or (status == 400 and "API_KEY" in json.dumps(res)):
            raise HTTPException(503, "The AI key is missing or wrong. Check GEMINI_API_KEY for the AI service.")
        if status == 429:
            raise HTTPException(503, "The AI writer's free daily limit is used up. Try again later.")
        if status == 404:
            raise HTTPException(502, f"The AI model '{self.model}' was not found. Check GEMINI_MODEL.")
        if status >= 400:
            raise HTTPException(502, f"The AI writer failed ({status}).")

        if res.get("promptFeedback", {}).get("blockReason"):
            raise HTTPException(502, "The AI writer declined this request. Edit the answers and try again.")
        candidate = (res.get("candidates") or [{}])[0]
        finish = candidate.get("finishReason", "")
        if finish == "MAX_TOKENS":
            raise HTTPException(502, "The draft was too long to finish. Try fewer pages.")
        if finish and finish != "STOP":
            raise HTTPException(502, "The AI writer declined this request. Edit the answers and try again.")

        parts = candidate.get("content", {}).get("parts", [])
        text = "".join(p.get("text", "") for p in parts if not p.get("thought"))
        try:
            data = json.loads(text)
            if not all(isinstance(data[k], list) for k in schema["required"] if schema["properties"][k] is TEXT_LIST):
                raise TypeError
        except (ValueError, KeyError, TypeError):
            raise HTTPException(502, "The AI writer sent a reply that could not be read.")

        meta = res.get("usageMetadata", {})
        usage = Usage(
            inputTokens=int(meta.get("promptTokenCount", 0)),
            # Thinking tokens are billed as output on paid projects, so count them too.
            outputTokens=int(meta.get("candidatesTokenCount", 0)) + int(meta.get("thoughtsTokenCount", 0)),
        )
        return data, usage, str(res.get("modelVersion") or self.model)
