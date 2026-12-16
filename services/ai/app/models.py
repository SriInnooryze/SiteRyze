"""Request and reply shapes. They mirror `packages/shared/src/aiDraft.ts`."""

from typing import Literal

from pydantic import BaseModel, Field

SlotKind = Literal[
    "heroTitle",
    "heroText",
    "buttonText",
    "sectionIntro",
    "serviceDescription",
    "aboutText",
    "ctaHeading",
    "ctaText",
    "formText",
    "seoTitle",
    "seoDescription",
]


class Service(BaseModel):
    name: str = Field(max_length=80)
    details: str = Field(default="", max_length=300)


class Contact(BaseModel):
    phone: str = ""
    email: str = ""
    address: str = ""


class Facts(BaseModel):
    """Everything the owner told us. The only allowed source of facts."""

    summary: str = Field(max_length=500)
    audience: str = Field(default="", max_length=200)
    services: list[Service] = Field(default_factory=list, max_length=12)
    area: str = Field(default="", max_length=120)
    difference: str = Field(default="", max_length=500)
    goal: Literal["enquiries", "quotes", "bookings", "calls"] = "enquiries"
    tone: Literal["professional", "friendly", "bold"] = "professional"
    contact: Contact = Field(default_factory=Contact)


class Business(BaseModel):
    name: str
    type: Literal["B2B", "B2C"]
    industry: str | None = None


class SlotContext(BaseModel):
    page: str
    serviceName: str | None = None
    ownerNotes: str | None = None


class Slot(BaseModel):
    key: str = Field(max_length=200)
    kind: SlotKind
    maxLength: int = Field(gt=0, le=2000)
    context: SlotContext


class DraftRequest(BaseModel):
    business: Business
    facts: Facts
    slots: list[Slot] = Field(max_length=400)


class Usage(BaseModel):
    inputTokens: int
    outputTokens: int


class DraftReply(BaseModel):
    slots: dict[str, str]
    usage: Usage
    provider: str
    model: str
    practice: bool


# ---------- Edit by chat: rewrite one section's wording ----------


class RewriteField(BaseModel):
    key: str = Field(max_length=200)
    label: str = Field(max_length=200)
    maxLength: int = Field(gt=0, le=2000)
    current: str = Field(max_length=2000)


class RewriteRequest(BaseModel):
    business: Business
    facts: Facts
    instruction: str = Field(min_length=1, max_length=300)
    page: str = Field(max_length=60)
    sectionType: str = Field(max_length=40)
    fields: list[RewriteField] = Field(min_length=1, max_length=40)


class RewriteReply(BaseModel):
    fields: dict[str, str]
    note: str = ""
    usage: Usage
    provider: str
    model: str
    practice: bool
