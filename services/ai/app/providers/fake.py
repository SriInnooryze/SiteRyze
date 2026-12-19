"""Stand-in writer used until an AI provider is approved.

It does not call any model. It arranges the owner's own words into each slot,
so the whole flow (form, API, cost tracking, fact checks, editor) works end to
end today. Its text is plain on purpose and never adds a fact.
"""

import re

from ..models import DraftReply, DraftRequest, Facts, RewriteReply, RewriteRequest, Slot, Usage
from ..prompt import build_prompt, build_rewrite_prompt, estimate_tokens

BUTTON = {"enquiries": "Send an enquiry", "quotes": "Request a quote", "bookings": "Book a visit", "calls": "Call us"}
CTA_HEADING = {
    "enquiries": "Have a question?",
    "quotes": "Need a quote?",
    "bookings": "Ready to visit?",
    "calls": "Want to talk it through?",
}
CTA_TEXT = {
    "enquiries": "Send us a message and we will get back to you.",
    "quotes": "Tell us what you need and we will send you a quote.",
    "bookings": "Tell us when suits you and we will confirm your visit.",
    "calls": "Leave your number and we will call you back.",
}


def sentence(text: str) -> str:
    """Trims, capitalises and ends with a full stop."""
    t = re.sub(r"\s+", " ", text).strip()
    if not t:
        return ""
    t = t[0].upper() + t[1:]
    return t if t[-1] in ".!?" else t + "."


def clip(text: str, limit: int) -> str:
    """Cuts at a word boundary so text never ends mid-word."""
    if len(text) <= limit:
        return text
    cut = text[: limit - 1].rsplit(" ", 1)[0].rstrip(",;:-")
    return cut + "…"


SHORTER = re.compile(r"\b(short|shorter|shorten|cut|trim|brief|briefer|concise|less text|fewer words)\b", re.I)
PRACTICE_NOTE = (
    "Practice mode can only make text shorter. Once the AI provider is switched on, "
    "you can ask for any change, like a friendlier tone or simpler words."
)


def shorten(text: str) -> str:
    """Keeps the first sentence; a single long sentence loses its last clause."""
    t = re.sub(r"\s+", " ", text).strip()
    sentences = re.split(r"(?<=[.!?])\s+", t)
    if len(sentences) > 1:
        return sentences[0]
    words = t.split(" ")
    if len(words) <= 8:
        return t
    # Cut at the last comma or "and" in the first two-thirds, else at two-thirds.
    head = " ".join(words[: max(6, len(words) * 2 // 3)])
    for mark in (", ", " and "):
        if mark in head:
            head = head.rsplit(mark, 1)[0]
            break
    end = "." if t.endswith(".") else ""
    return head.rstrip(",;:- ") + end


def lower_first(text: str) -> str:
    """"Plant teams" -> "plant teams" mid-sentence; leaves "IT teams" and "CNC shops" alone."""
    return text[0].lower() + text[1:] if len(text) > 1 and text[1].islower() else text


def first_sentence(text: str) -> str:
    return re.split(r"(?<=[.!?])\s", sentence(text), maxsplit=1)[0]


class FakeProvider:
    name = "fake"
    model = "practice-writer"
    practice = True

    def draft(self, req: DraftRequest) -> DraftReply:
        out = {s.key: clip(self.write(s, req), s.maxLength) for s in req.slots}
        out = {k: v for k, v in out.items() if v}
        system, user = build_prompt(req)
        return DraftReply(
            slots=out,
            usage=Usage(
                inputTokens=estimate_tokens(system + user),
                outputTokens=estimate_tokens(" ".join(out.values())),
            ),
            provider=self.name,
            model=self.model,
            practice=self.practice,
        )

    def rewrite(self, req: RewriteRequest) -> RewriteReply:
        system, user = build_rewrite_prompt(req)
        if SHORTER.search(req.instruction):
            fields = {f.key: shorten(f.current) for f in req.fields if f.current}
            note = ""
        else:
            fields, note = {}, PRACTICE_NOTE
        return RewriteReply(
            fields=fields,
            note=note,
            usage=Usage(inputTokens=estimate_tokens(system + user), outputTokens=estimate_tokens(" ".join(fields.values()))),
            provider=self.name,
            model=self.model,
            practice=self.practice,
        )

    def write(self, slot: Slot, req: DraftRequest) -> str:
        f: Facts = req.facts
        name = req.business.name
        page = slot.context.page
        summary = sentence(f.summary)
        who = f" for {lower_first(f.audience.strip().rstrip('.'))}" if f.audience.strip() else ""
        # A local business is visited ("Find us in Anna Nagar"); a supplier travels ("We work across Tamil Nadu").
        place = "Find us in" if req.business.type == "B2C" else "We work across"
        where = sentence(f"{place} {f.area.strip()}") if f.area.strip() else ""

        match slot.kind:
            case "heroTitle":
                return name
            case "heroText":
                return " ".join(p for p in [summary, where] if p)
            case "buttonText":
                return BUTTON[f.goal]
            case "sectionIntro":
                return sentence(f"What {name} offers{who}")
            case "serviceDescription":
                return sentence(slot.context.ownerNotes or "")
            case "aboutText":
                return " ".join(p for p in [summary, sentence(f.difference), where] if p)
            case "ctaHeading":
                return CTA_HEADING[f.goal]
            case "ctaText" | "formText":
                return CTA_TEXT[f.goal]
            case "seoTitle":
                return name if page.lower() == "home" else f"{page} | {name}"
            case "seoDescription":
                if page.lower() == "about" and f.difference.strip():
                    return first_sentence(f.difference)
                return first_sentence(f.summary)
        return ""


def keep(items: list, limits: dict[str, int]) -> dict[str, str]:
    """For AI replies: only requested keys, whitespace tidied, cut to their length; empty ones dropped."""
    out: dict[str, str] = {}
    for item in items:
        key, value = item.get("key"), " ".join(str(item.get("text", "")).split())
        if key in limits and value:
            out[key] = clip(value, limits[key])
    return out
