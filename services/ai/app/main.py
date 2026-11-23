"""SiteRyze AI service (Stage 2).

Only the Node API calls this service; the browser never does. It will take a
layout's section list, the section schemas and the owner's facts, and return
section JSON. It must never invent clients, certifications, prices or results.

Blocked on: the approved AI provider and the per-business cost limit.
"""

from fastapi import FastAPI

app = FastAPI(title="SiteRyze AI", version="0.1.0")


@app.get("/health")
def health() -> dict[str, bool]:
    return {"ok": True}
