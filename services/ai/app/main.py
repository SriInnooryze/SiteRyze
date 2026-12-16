"""SiteRyze AI service (Stage 2).

Only the Node API calls this service; the browser never does. It takes the
text slots the API allows (see packages/shared/src/aiDraft.ts) and the owner's
facts, and returns text for those slots. It must never invent clients,
certifications, prices or results; the API checks every reply again.

Until an AI provider is approved, AI_PROVIDER=fake uses a stand-in writer.
"""

import hmac
import os

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException

from .models import DraftReply, DraftRequest, RewriteReply, RewriteRequest
from .providers import get_provider

load_dotenv()

app = FastAPI(title="SiteRyze AI", version="0.2.0")


def service_key() -> str:
    key = os.environ.get("AI_SERVICE_KEY", "")
    if len(key) < 16:
        raise HTTPException(503, "AI_SERVICE_KEY is not set (at least 16 characters)")
    return key


def require_api(x_service_key: str = Header(default="")) -> None:
    """Only the Node API knows this key."""
    if not hmac.compare_digest(x_service_key.encode(), service_key().encode()):
        raise HTTPException(401, "Unknown caller")


@app.get("/health")
def health() -> dict[str, object]:
    provider = get_provider()
    return {"ok": True, "provider": provider.name, "practice": provider.practice}


@app.post("/v1/draft", response_model=DraftReply, dependencies=[Depends(require_api)])
def draft(req: DraftRequest) -> DraftReply:
    return get_provider().draft(req)


@app.post("/v1/rewrite", response_model=RewriteReply, dependencies=[Depends(require_api)])
def rewrite(req: RewriteRequest) -> RewriteReply:
    """Edit by chat: rewrites the wording of one section as the owner asked."""
    return get_provider().rewrite(req)
