"""Claude writer, tested with a stand-in client: no network calls, no cost."""

import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.models import DraftRequest
from app.providers.claude import ClaudeProvider

from .test_draft import REQUEST


class StubClient:
    def __init__(self, text: str = "", stop_reason: str = "end_turn"):
        self.calls: list[dict] = []
        self.reply = SimpleNamespace(
            content=[SimpleNamespace(type="text", text=text)],
            stop_reason=stop_reason,
            model="claude-opus-5-5",
            usage=SimpleNamespace(input_tokens=1200, output_tokens=300),
        )
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self.create))

    def create(self, **kwargs):
        self.calls.append(kwargs)
        return self.reply


def provider(text: str = "", stop_reason: str = "end_turn") -> tuple[ClaudeProvider, StubClient]:
    stub = StubClient(text, stop_reason)
    return ClaudeProvider(client=stub), stub


def reply(*pairs: tuple[str, str]) -> str:
    return json.dumps({"slots": [{"key": k, "text": t} for k, t in pairs]})


def test_sends_rules_and_facts_with_a_fixed_reply_shape(monkeypatch):
    monkeypatch.delenv("ANTHROPIC_MODEL", raising=False)
    p, stub = provider(reply(("/::home-hero::buttonText", "Request a quote")))
    p.draft(DraftRequest.model_validate(REQUEST))
    call = stub.calls[0]
    assert call["model"] == "claude-opus-5-5"
    assert "Use ONLY the facts in OWNER FACTS" in call["system"]
    assert "hydraulic seals and gaskets" in call["messages"][0]["content"]
    assert call["output_config"]["format"]["type"] == "json_schema"
    assert call["fallbacks"] == "default"


def test_keeps_only_requested_slots_within_their_limits():
    long_text = "Hydraulic seals and gaskets for plant maintenance teams in Tamil Nadu " * 3
    p, _ = provider(reply(
        ("/::home-hero::buttonText", "  Request   a quote "),
        ("/::@seo::description", long_text),
        ("/::invented-slot::text", "Not asked for"),
        ("/about::@seo::title", ""),
    ))
    out = p.draft(DraftRequest.model_validate(REQUEST))
    assert out.slots["/::home-hero::buttonText"] == "Request a quote"
    assert len(out.slots["/::@seo::description"]) <= 20
    assert "/::invented-slot::text" not in out.slots
    assert "/about::@seo::title" not in out.slots
    assert out.practice is False and out.provider == "claude"
    assert out.usage.inputTokens == 1200 and out.usage.outputTokens == 300


@pytest.mark.parametrize("stop_reason", ["refusal", "max_tokens"])
def test_unfinished_replies_fail_clearly(stop_reason):
    p, _ = provider(reply(), stop_reason)
    with pytest.raises(HTTPException) as err:
        p.draft(DraftRequest.model_validate(REQUEST))
    assert err.value.status_code == 502


def test_unreadable_reply_fails_clearly():
    p, _ = provider("not json")
    with pytest.raises(HTTPException):
        p.draft(DraftRequest.model_validate(REQUEST))


def test_model_can_be_changed(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_MODEL", "claude-sonnet-5-5")
    p, stub = provider(reply())
    p.draft(DraftRequest.model_validate(REQUEST))
    assert stub.calls[0]["model"] == "claude-sonnet-5-5"


def test_rewrite_keeps_only_known_fields_and_passes_the_note():
    from app.models import RewriteRequest

    req = RewriteRequest.model_validate({
        "business": REQUEST["business"], "facts": REQUEST["facts"], "instruction": "make it friendlier",
        "page": "Home", "sectionType": "hero",
        "fields": [{"key": "text", "label": "Text", "maxLength": 30, "current": "We make seals."}],
    })
    body = json.dumps({"fields": [{"key": "text", "text": "Hello! We make hydraulic seals for your machines."},
                                   {"key": "price", "text": "Rs 500"}], "note": "Done."})
    p, stub = provider(body)
    out = p.rewrite(req)
    assert list(out.fields) == ["text"] and len(out.fields["text"]) <= 30
    assert out.note == "Done."
    assert stub.calls[0]["output_config"]["format"]["schema"]["required"] == ["fields", "note"]
