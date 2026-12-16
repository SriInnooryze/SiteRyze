"""The instructions a real AI provider will get.

Kept here, next to the stand-in writer, so the rules are written once and
reviewed before any provider is switched on. The Node API checks the reply
again (`applyDraft` in packages/shared), so a model that breaks a rule only
loses that piece of text; it can never publish anything.
"""

import json

from .models import DraftRequest

RULES = """You write the first draft of a small-business website.

Rules you must follow:
- Use ONLY the facts in OWNER FACTS. Do not invent clients, certifications,
  awards, prices, discounts, years in business, numbers, results or guarantees.
- Do not use words like "best", "leading", "trusted", "award-winning" unless the
  owner used them.
- Write in the requested tone. Plain, clear English. No exclamation marks.
- Fill every slot listed in SLOTS. Keep each one under its maxLength.
- For serviceDescription slots, describe only that service, using the owner's notes.
- If the facts give you nothing true to write for a slot, leave that slot out.
- Reply with JSON only: {"slots": [{"key": "<key>", "text": "<text>"}, ...]}
"""


def build_prompt(req: DraftRequest) -> tuple[str, str]:
    """Returns (system, user) messages."""
    facts = req.facts.model_dump()
    slots = [s.model_dump() for s in req.slots]
    user = (
        f"BUSINESS: {req.business.name} ({req.business.type}, {req.business.industry or 'industry not given'})\n\n"
        f"OWNER FACTS:\n{json.dumps(facts, ensure_ascii=False, indent=1)}\n\n"
        f"SLOTS:\n{json.dumps(slots, ensure_ascii=False)}"
    )
    return RULES, user


def estimate_tokens(text: str) -> int:
    """Rough count (about 4 characters per token) for cost tracking."""
    return max(1, len(text) // 4)
