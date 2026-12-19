"""Picks the writer named in AI_PROVIDER.

"fake" (default): the stand-in practice writer, no AI calls and no cost.
"claude": Claude through the Anthropic API; needs ANTHROPIC_API_KEY (see claude.py).
"gemini": Google Gemini; needs GEMINI_API_KEY (see gemini.py).
Another provider: write a class with the same `draft()` method (see base.py),
send `build_prompt()` to the model, and register it below.
"""

import os

from .base import DraftProvider
from .fake import FakeProvider



def _claude() -> DraftProvider:
    # Imported only when chosen, so practice mode works without the Anthropic SDK.
    from .claude import ClaudeProvider

    return ClaudeProvider()


def _gemini() -> DraftProvider:
    from .gemini import GeminiProvider

    return GeminiProvider()


PROVIDERS = {"fake": FakeProvider, "claude": _claude, "gemini": _gemini}


def get_provider() -> DraftProvider:
    name = os.environ.get("AI_PROVIDER", "fake").strip().lower()
    if name not in PROVIDERS:
        raise RuntimeError(f"Unknown AI_PROVIDER '{name}'. Known: {', '.join(PROVIDERS)}")
    return PROVIDERS[name]()
