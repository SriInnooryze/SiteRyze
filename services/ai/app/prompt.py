"""The instructions a real AI provider will get.

Kept here, next to the stand-in writer, so the rules are written once and
reviewed before any provider is switched on. The Node API checks the reply
again (`applyDraft` in packages/shared), so a model that breaks a rule only
loses that piece of text; it can never publish anything.
"""

import json

from .models import DraftRequest, RewriteRequest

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


REWRITE_RULES = """You edit the wording of one section of a small-business website.

Rules you must follow:
- Do what the owner's INSTRUCTION asks, for the FIELDS listed. Change only what the
  instruction is about; return a field unchanged if it does not apply to it.
- Use ONLY facts from OWNER FACTS, the fields' current text and the instruction itself.
  Do not invent clients, certifications, awards, prices, discounts, years, numbers,
  results or guarantees. Do not add words like "best", "leading" or "trusted" unless
  the owner used them.
- Plain, clear English. No exclamation marks. Keep each field under its maxLength.
- If the instruction asks for something you cannot do with these rules (for example
  inventing a review or a price), leave the fields unchanged and say why in "note",
  in one short sentence to the owner.
- Reply with JSON only: {"fields": [{"key": "<key>", "text": "<text>"}, ...], "note": "<note or empty>"}
"""


def build_rewrite_prompt(req: RewriteRequest) -> tuple[str, str]:
    """Returns (system, user) messages for a one-section rewrite."""
    fields = [f.model_dump() for f in req.fields]
    user = (
        f"BUSINESS: {req.business.name} ({req.business.type}, {req.business.industry or 'industry not given'})\n\n"
        f"OWNER FACTS:\n{json.dumps(req.facts.model_dump(), ensure_ascii=False, indent=1)}\n\n"
        f"PAGE: {req.page}\nSECTION TYPE: {req.sectionType}\n\n"
        f"FIELDS:\n{json.dumps(fields, ensure_ascii=False)}\n\n"
        f"INSTRUCTION FROM THE OWNER:\n{req.instruction}"
    )
    return REWRITE_RULES, user


def estimate_tokens(text: str) -> int:
    """Rough count (about 4 characters per token) for cost tracking."""
    return max(1, len(text) // 4)
