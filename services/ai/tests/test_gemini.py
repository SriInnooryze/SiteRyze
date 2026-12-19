"""Gemini writer, tested with a stand-in for Google: no network calls, no cost."""

import json

import pytest
from fastapi import HTTPException

from app.models import DraftRequest, RewriteRequest
from app.providers.gemini import GeminiProvider

from .test_draft import REQUEST


class StubSend:
    def __init__(self, status: int = 200, res: dict | None = None):
        self.calls: list[tuple[str, dict, dict]] = []
        self.status, self.res = status, res or {}

    def __call__(self, url: str, body: dict, headers: dict):
        self.calls.append((url, body, headers))
        return self.status, self.res


def answer(text: str, finish: str = "STOP", **extra) -> dict:
    return {
        "candidates": [{"content": {"parts": [{"text": text}]}, "finishReason": finish}],
        "usageMetadata": {"promptTokenCount": 1200, "candidatesTokenCount": 300, "thoughtsTokenCount": 50},
        "modelVersion": "gemini-test-flash",
        **extra,
    }


def slots(*pairs: tuple[str, str]) -> str:
    return json.dumps({"slots": [{"key": k, "text": t} for k, t in pairs]})


@pytest.fixture(autouse=True)
def key(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key-not-real")
    monkeypatch.delenv("GEMINI_MODEL", raising=False)


def provider(status: int = 200, res: dict | None = None) -> tuple[GeminiProvider, StubSend]:
    stub = StubSend(status, res)
    return GeminiProvider(send=stub), stub


def test_sends_rules_and_facts_with_a_fixed_reply_shape_and_key_in_header():
    p, stub = provider(res=answer(slots(("/::home-hero::buttonText", "Request a quote"))))
    p.draft(DraftRequest.model_validate(REQUEST))
    url, body, headers = stub.calls[0]
    assert url.endswith("/models/gemini-flash-lite-latest:generateContent")
    assert "key=" not in url and headers["x-goog-api-key"] == "test-key-not-real"
    assert "Use ONLY the facts in OWNER FACTS" in body["systemInstruction"]["parts"][0]["text"]
    assert "hydraulic seals and gaskets" in body["contents"][0]["parts"][0]["text"]
    assert body["generationConfig"]["responseMimeType"] == "application/json"
    assert body["generationConfig"]["responseSchema"]["required"] == ["slots"]


def test_keeps_only_requested_slots_within_their_limits():
    long_text = "Hydraulic seals and gaskets for plant maintenance teams in Tamil Nadu " * 3
    p, _ = provider(res=answer(slots(
        ("/::home-hero::buttonText", "  Request   a quote "),
        ("/::@seo::description", long_text),
        ("/::invented-slot::text", "Not asked for"),
    )))
    out = p.draft(DraftRequest.model_validate(REQUEST))
    assert out.slots["/::home-hero::buttonText"] == "Request a quote"
    assert len(out.slots["/::@seo::description"]) <= 20
    assert "/::invented-slot::text" not in out.slots
    assert out.practice is False and out.provider == "gemini" and out.model == "gemini-test-flash"
    assert out.usage.inputTokens == 1200 and out.usage.outputTokens == 350


def test_thinking_parts_are_ignored():
    res = answer(slots(("/::home-hero::buttonText", "Request a quote")))
    res["candidates"][0]["content"]["parts"].insert(0, {"text": "Let me think...", "thought": True})
    p, _ = provider(res=res)
    assert p.draft(DraftRequest.model_validate(REQUEST)).slots["/::home-hero::buttonText"] == "Request a quote"


@pytest.mark.parametrize("res", [
    answer(slots(), finish="MAX_TOKENS"),
    answer(slots(), finish="SAFETY"),
    {"promptFeedback": {"blockReason": "SAFETY"}},
    answer("not json"),
])
def test_unfinished_or_unreadable_replies_fail_clearly(res):
    p, _ = provider(res=res)
    with pytest.raises(HTTPException) as err:
        p.draft(DraftRequest.model_validate(REQUEST))
    assert err.value.status_code == 502


@pytest.mark.parametrize("status,res,code,words", [
    (400, {"error": {"details": [{"reason": "API_KEY_INVALID"}]}}, 503, "GEMINI_API_KEY"),
    (403, {}, 503, "GEMINI_API_KEY"),
    (429, {}, 503, "limit"),
    (404, {}, 502, "GEMINI_MODEL"),
    (500, {}, 502, "500"),
])
def test_google_errors_become_clear_messages(status, res, code, words):
    p, _ = provider(status, res)
    with pytest.raises(HTTPException) as err:
        p.draft(DraftRequest.model_validate(REQUEST))
    assert err.value.status_code == code and words in err.value.detail


def test_missing_key_fails_without_calling_google(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY")
    p, stub = provider(res=answer(slots()))
    with pytest.raises(HTTPException) as err:
        p.draft(DraftRequest.model_validate(REQUEST))
    assert err.value.status_code == 503 and stub.calls == []


def test_model_can_be_changed(monkeypatch):
    monkeypatch.setenv("GEMINI_MODEL", "gemini-flash-latest")
    p, stub = provider(res=answer(slots()))
    p.draft(DraftRequest.model_validate(REQUEST))
    assert "/models/gemini-flash-latest:" in stub.calls[0][0]


def test_rewrite_keeps_only_known_fields_and_passes_the_note():
    req = RewriteRequest.model_validate({
        "business": REQUEST["business"], "facts": REQUEST["facts"], "instruction": "make it friendlier",
        "page": "Home", "sectionType": "hero",
        "fields": [{"key": "text", "label": "Text", "maxLength": 30, "current": "We make seals."}],
    })
    body = json.dumps({"fields": [{"key": "text", "text": "Hello! We make hydraulic seals for your machines."},
                                   {"key": "price", "text": "Rs 500"}], "note": "Done."})
    p, stub = provider(res=answer(body))
    out = p.rewrite(req)
    assert list(out.fields) == ["text"] and len(out.fields["text"]) <= 30
    assert out.note == "Done."
    assert stub.calls[0][1]["generationConfig"]["responseSchema"]["required"] == ["fields", "note"]


def test_provider_is_picked_by_setting(monkeypatch):
    from app.providers import get_provider

    monkeypatch.setenv("AI_PROVIDER", "gemini")
    assert get_provider().name == "gemini"


def test_slow_google_reply_becomes_a_clear_timeout(monkeypatch):
    import urllib.request

    from app.providers import gemini

    def slow(*args, **kwargs):
        raise TimeoutError("timed out")

    monkeypatch.setattr(urllib.request, "urlopen", slow)
    with pytest.raises(HTTPException) as err:
        gemini.send_http("https://example.invalid", {}, {})
    assert err.value.status_code == 504 and "too long" in err.value.detail
