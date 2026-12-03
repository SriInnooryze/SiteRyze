"""Picks the writer named in AI_PROVIDER.

Only "fake" exists until the AI provider and cost limits are approved. To add
the real one: write a class with the same `draft()` method as FakeProvider
(see base.py), send `build_prompt()` to the model, and register it below.
"""

import os

from .base import DraftProvider
from .fake import FakeProvider

PROVIDERS: dict[str, type] = {"fake": FakeProvider}


def get_provider() -> DraftProvider:
    name = os.environ.get("AI_PROVIDER", "fake").strip().lower()
    if name not in PROVIDERS:
        raise RuntimeError(f"Unknown AI_PROVIDER '{name}'. Known: {', '.join(PROVIDERS)}")
    return PROVIDERS[name]()
