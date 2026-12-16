from fastapi.testclient import TestClient

from app.main import app

KEY = "test-key-test-key-1234"

REQUEST = {
    "business": {"name": "Maxseal Industries", "type": "B2B", "industry": "manufacturing"},
    "facts": {
        "summary": "we make hydraulic seals and gaskets",
        "audience": "plant maintenance teams",
        "services": [{"name": "Hydraulic seals", "details": "made to drawing in small batches"}, {"name": "Gaskets", "details": ""}],
        "area": "Tamil Nadu",
        "difference": "Same-week dispatch on stocked sizes.",
        "goal": "quotes",
        "tone": "professional",
        "contact": {"phone": "", "email": "", "address": ""},
    },
    "slots": [
        {"key": "/::home-hero::text", "kind": "heroText", "maxLength": 400, "context": {"page": "Home"}},
        {"key": "/::home-hero::buttonText", "kind": "buttonText", "maxLength": 40, "context": {"page": "Home"}},
        {"key": "/::home-capabilities::items.0.description", "kind": "serviceDescription", "maxLength": 300,
         "context": {"page": "Home", "serviceName": "Hydraulic seals", "ownerNotes": "made to drawing in small batches"}},
        {"key": "/::home-capabilities::items.1.description", "kind": "serviceDescription", "maxLength": 300,
         "context": {"page": "Home", "serviceName": "Gaskets", "ownerNotes": ""}},
        {"key": "/about::@seo::title", "kind": "seoTitle", "maxLength": 70, "context": {"page": "About"}},
        {"key": "/::@seo::description", "kind": "seoDescription", "maxLength": 20, "context": {"page": "Home"}},
    ],
}


def client(monkeypatch):
    monkeypatch.setenv("AI_SERVICE_KEY", KEY)
    monkeypatch.setenv("AI_PROVIDER", "fake")
    return TestClient(app)


def test_rejects_unknown_caller(monkeypatch):
    res = client(monkeypatch).post("/v1/draft", json=REQUEST, headers={"X-Service-Key": "wrong-key-wrong-key"})
    assert res.status_code == 401


def test_fake_writes_only_from_owner_facts(monkeypatch):
    res = client(monkeypatch).post("/v1/draft", json=REQUEST, headers={"X-Service-Key": KEY})
    assert res.status_code == 200
    body = res.json()
    slots = body["slots"]
    assert body["practice"] is True
    assert slots["/::home-hero::text"] == "We make hydraulic seals and gaskets. We work across Tamil Nadu."
    assert slots["/::home-hero::buttonText"] == "Request a quote"
    assert slots["/::home-capabilities::items.0.description"] == "Made to drawing in small batches."
    # No owner notes: nothing is made up, the slot is simply left out.
    assert "/::home-capabilities::items.1.description" not in slots
    assert slots["/about::@seo::title"] == "About | Maxseal Industries"
    # Respects maxLength and cuts at a word.
    assert len(slots["/::@seo::description"]) <= 20
    assert body["usage"]["inputTokens"] > 0


def test_unknown_provider_fails_loudly(monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "nope")
    from app.providers import get_provider
    import pytest

    with pytest.raises(RuntimeError):
        get_provider()


def test_audience_reads_naturally_mid_sentence():
    from app.providers.fake import lower_first

    assert lower_first("Plant maintenance teams") == "plant maintenance teams"
    assert lower_first("IT teams") == "IT teams"


def test_local_business_says_where_to_find_it(monkeypatch):
    req = {**REQUEST, "business": {"name": "Pulse", "type": "B2C", "industry": "fitness"}}
    res = client(monkeypatch).post("/v1/draft", json=req, headers={"X-Service-Key": KEY})
    assert res.json()["slots"]["/::home-hero::text"].endswith("Find us in Tamil Nadu.")


REWRITE = {
    "business": REQUEST["business"],
    "facts": REQUEST["facts"],
    "page": "Home",
    "sectionType": "hero",
    "fields": [
        {"key": "title", "label": "Headline", "maxLength": 120, "current": "Seals"},
        {"key": "text", "label": "Text", "maxLength": 400,
         "current": "We make hydraulic seals and gaskets. We work across Tamil Nadu."},
    ],
}


def test_practice_rewrite_can_make_text_shorter(monkeypatch):
    res = client(monkeypatch).post("/v1/rewrite", json={**REWRITE, "instruction": "Make this shorter"}, headers={"X-Service-Key": KEY})
    body = res.json()
    assert body["fields"]["text"] == "We make hydraulic seals and gaskets."
    assert body["note"] == "" and body["practice"] is True


def test_practice_rewrite_explains_what_it_cannot_do(monkeypatch):
    res = client(monkeypatch).post("/v1/rewrite", json={**REWRITE, "instruction": "Sound friendlier"}, headers={"X-Service-Key": KEY})
    assert res.json()["fields"] == {}
    assert "only make text shorter" in res.json()["note"]
