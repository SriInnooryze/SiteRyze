import { z } from "zod";
import { newSection } from "./editing";
import type { Page, Section, SiteContent } from "./sections";

/**
 * Stage 2: AI first draft.
 *
 * The AI never gets to write a whole site. This file decides exactly which text
 * "slots" it may fill (headlines, intros, descriptions, SEO text), builds the
 * request from the owner's own answers, and applies the reply with checks:
 * - Facts (prices, quotes, numbers, clients, certifications, hours) are never AI slots.
 * - Service names come only from the owner's list; the AI only describes them.
 * - Any text that mentions a number, price or claim the owner did not give is dropped.
 * - Contact details are copied from the owner's answers by code, not by the AI.
 * The API runs `applyDraft`, so these rules hold whatever the AI service returns.
 */

const short = (max: number) => z.string().trim().max(max);

export const AI_GOALS = ["enquiries", "quotes", "bookings", "calls"] as const;
export const AI_TONES = ["professional", "friendly", "bold"] as const;

/** What the owner tells us. Stored on Business.details so the form is pre-filled next time. */
export const businessFactsSchema = z.object({
  summary: short(500).min(10, "Tell us a little more (at least 10 characters)"),
  audience: short(200),
  services: z
    .array(z.object({ name: short(80).min(1, "Can't be empty"), details: short(300) }))
    .max(12, "Up to 12 services"),
  area: short(120),
  difference: short(500),
  goal: z.enum(AI_GOALS),
  tone: z.enum(AI_TONES),
  contact: z.object({
    phone: short(30),
    email: z
      .string()
      .trim()
      .max(200)
      .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email or leave it empty"),
    address: short(300),
  }),
});

export type BusinessFacts = z.infer<typeof businessFactsSchema>;

export const emptyFacts = (): BusinessFacts => ({
  summary: "",
  audience: "",
  services: [],
  area: "",
  difference: "",
  goal: "enquiries",
  tone: "professional",
  contact: { phone: "", email: "", address: "" },
});

/** Reads whatever is stored in Business.details; anything unusable becomes empty. */
export function readStoredFacts(details: unknown): BusinessFacts {
  const stored = (details as { facts?: unknown } | null)?.facts;
  const parsed = businessFactsSchema.partial().safeParse(stored ?? {});
  return { ...emptyFacts(), ...(parsed.success ? parsed.data : {}) };
}

export const SLOT_KINDS = [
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
] as const;
export type SlotKind = (typeof SLOT_KINDS)[number];

/** One piece of text the AI may write. `key` says where it goes; the AI never chooses that. */
export interface DraftSlot {
  key: string;
  kind: SlotKind;
  maxLength: number;
  /** Page title, and for service descriptions the owner's service name and notes. */
  context: { page: string; serviceName?: string; ownerNotes?: string };
}

export interface DraftRequest {
  business: { name: string; type: "B2B" | "B2C"; industry: string | null };
  facts: BusinessFacts;
  slots: DraftSlot[];
}

export const draftReplySchema = z.object({
  slots: z.record(z.string(), z.string()),
  usage: z.object({ inputTokens: z.number().int().min(0), outputTokens: z.number().int().min(0) }),
  provider: z.string(),
  model: z.string(),
  /** True while the stand-in writer is used (no AI provider approved yet). */
  practice: z.boolean(),
});
export type DraftReply = z.infer<typeof draftReplySchema>;

const key = (slug: string, sectionId: string, field: string) => `${slug}::${sectionId}::${field}`;
const SEO = "@seo";

/** Sections that list what the business offers: filled from the owner's services. */
export function offerSectionIds(content: SiteContent, layoutOffer?: string[]): Set<string> {
  if (layoutOffer?.length) return new Set(layoutOffer);
  const home = content.pages.find((p) => p.slug === "/");
  const first = home?.sections.find((s) => s.type === "services");
  return new Set(first ? [first.id] : []);
}

/** Lists every slot the AI may fill on this site. */
export function buildDraftSlots(content: SiteContent, facts: BusinessFacts, layoutOffer?: string[]): DraftSlot[] {
  const offer = offerSectionIds(content, layoutOffer);
  const slots: DraftSlot[] = [];
  for (const page of content.pages) {
    const at = (sectionId: string, field: string, kind: SlotKind, maxLength: number, extra: Partial<DraftSlot["context"]> = {}) =>
      slots.push({ key: key(page.slug, sectionId, field), kind, maxLength, context: { page: page.title, ...extra } });

    at(SEO, "title", "seoTitle", 70);
    at(SEO, "description", "seoDescription", 160);
    for (const s of page.sections) {
      switch (s.type) {
        case "hero":
          at(s.id, "title", "heroTitle", 120);
          at(s.id, "text", "heroText", 400);
          at(s.id, "buttonText", "buttonText", 40);
          break;
        case "services":
          if (offer.has(s.id) && facts.services.length > 0) {
            at(s.id, "intro", "sectionIntro", 400);
            facts.services.forEach((svc, i) =>
              at(s.id, `items.${i}.description`, "serviceDescription", 300, { serviceName: svc.name, ownerNotes: svc.details }),
            );
          }
          break;
        case "about":
          at(s.id, "text", "aboutText", 2000);
          break;
        case "cta":
          at(s.id, "heading", "ctaHeading", 80);
          at(s.id, "text", "ctaText", 300);
          break;
        case "enquiryForm":
          at(s.id, "text", "formText", 300);
          break;
        // Testimonials, pricing, key numbers, FAQ, gallery and hours are facts or
        // photos: only the owner can supply them, so the AI never touches them.
        default:
          break;
      }
    }
  }
  return slots;
}

export function buildDraftRequest(
  business: DraftRequest["business"],
  content: SiteContent,
  facts: BusinessFacts,
  layoutOffer?: string[],
): DraftRequest {
  return { business, facts, slots: buildDraftSlots(content, facts, layoutOffer) };
}

/* ---------- Fact guard ---------- */

/** Words that make a claim only the owner can make. Allowed only if the owner used them. */
const CLAIM_WORDS = [
  "iso",
  "certified",
  "certification",
  "accredited",
  "award",
  "award-winning",
  "guarantee",
  "guaranteed",
  "warranty",
  "licensed",
  "approved",
  "leading",
  "best",
  "largest",
  "trusted by",
  "established",
  "since",
  "years",
  "clients include",
  "free",
  "discount",
  "cheapest",
];
const CURRENCY = /[₹$€£¥]|\b(?:rs\.?|inr|usd|eur|gbp|lakh|lakhs|crore|crores)\b/i;

const norm = (s: string) => s.toLowerCase().replace(/(\d),(?=\d)/g, "$1");

/**
 * Returns the reasons this text cannot be used, or [] if every number, price and
 * claim in it already appears in what the owner told us.
 */
export function unsupportedClaims(text: string, ownerText: string): string[] {
  const t = norm(text);
  const source = norm(ownerText);
  const problems: string[] = [];
  for (const n of t.match(/\d+(?:\.\d+)?/g) ?? []) {
    if (!new RegExp(`(^|[^\\d])${n.replace(/\./g, "\\.")}([^\\d]|$)`).test(source)) problems.push(`number “${n}”`);
  }
  const money = t.match(CURRENCY);
  if (money && !source.match(CURRENCY)) problems.push(`price “${money[0]}”`);
  for (const w of CLAIM_WORDS) {
    const re = new RegExp(`\\b${w.replace(/[-\s]/g, "[-\\s]")}\\b`);
    if (re.test(t) && !re.test(source)) problems.push(`claim “${w}”`);
  }
  return problems;
}

/** Everything the owner typed, plus the business name: the only source of facts. */
export function ownerText(businessName: string, facts: BusinessFacts): string {
  return [
    businessName,
    facts.summary,
    facts.audience,
    facts.area,
    facts.difference,
    ...facts.services.flatMap((s) => [s.name, s.details]),
    facts.contact.phone,
    facts.contact.email,
    facts.contact.address,
  ].join("\n");
}

/* ---------- Apply ---------- */

export interface DraftResult {
  content: SiteContent;
  /** Slot keys that were written. */
  filled: string[];
  /** Slots the AI wrote but we threw away, with the reason, for the owner to write. */
  skipped: { key: string; page: string; reason: string }[];
}

const clean = (v: unknown, max: number) =>
  typeof v === "string"
    ? v
        .replace(/<[^>]*>/g, "") // never let markup through
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";

/**
 * Puts the AI's text into a copy of the site. Only known slots are used; unknown
 * keys are ignored. Returns content that still passes siteContentSchema.
 */
export function applyDraft(
  content: SiteContent,
  request: DraftRequest,
  reply: Pick<DraftReply, "slots">,
  layoutOffer?: string[],
): DraftResult {
  const facts = request.facts;
  const source = ownerText(request.business.name, facts);
  const offer = offerSectionIds(content, layoutOffer);
  const filled: string[] = [];
  const skipped: DraftResult["skipped"] = [];

  const text = new Map<string, string>();
  for (const slot of request.slots) {
    const value = clean(reply.slots[slot.key], slot.maxLength);
    if (!value) continue;
    const problems = unsupportedClaims(value, source);
    if (problems.length) {
      skipped.push({ key: slot.key, page: slot.context.page, reason: `mentioned ${problems.join(", ")} that you did not give us` });
      continue;
    }
    text.set(slot.key, value);
    filled.push(slot.key);
  }
  const get = (slug: string, id: string, field: string) => text.get(key(slug, id, field));

  // Contact details given but nowhere to show them: add a contact section
  // (on the Contact page if there is one) so visitors and Google can see them.
  const c = facts.contact;
  const hasLocation = content.pages.some((p) => p.sections.some((s) => s.type === "location"));
  let base = content.pages;
  if ((c.phone || c.email || c.address) && !hasLocation) {
    const target = content.pages.find((p) => p.slug === "/contact") ?? content.pages.find((p) => p.slug === "/")!;
    if (target.sections.length < 30) {
      const section = newSection("location", content.pages.flatMap((p) => p.sections.map((s) => s.id)));
      if (section.type === "location") section.content.heading = "Contact details";
      base = content.pages.map((p) => (p === target ? { ...p, sections: [...p.sections, section] } : p));
    }
  }

  const pages: Page[] = base.map((page) => {
    const seoTitle = get(page.slug, SEO, "title");
    const seoDescription = get(page.slug, SEO, "description");
    return {
      ...page,
      seo: { ...page.seo, ...(seoTitle ? { title: seoTitle } : {}), ...(seoDescription ? { description: seoDescription } : {}) },
      sections: page.sections.map((s) => fillSection(s, page.slug, get, facts, offer)),
    };
  });
  return { content: { ...content, pages }, filled, skipped };
}

function fillSection(
  s: Section,
  slug: string,
  get: (slug: string, id: string, field: string) => string | undefined,
  facts: BusinessFacts,
  offer: Set<string>,
): Section {
  const g = (field: string) => get(slug, s.id, field);
  switch (s.type) {
    case "hero": {
      const t = g("text");
      return {
        ...s,
        content: {
          ...s.content,
          title: g("title") ?? s.content.title,
          text: t ?? s.content.text,
          buttonText: g("buttonText") ?? s.content.buttonText,
          placeholder: t ? false : s.content.placeholder,
        },
      };
    }
    case "services": {
      if (!offer.has(s.id) || facts.services.length === 0) return s;
      // Names are the owner's own words; descriptions are the AI's, or the owner's notes.
      const items = facts.services.map((svc, i) => ({ title: svc.name, description: g(`items.${i}.description`) ?? svc.details }));
      return { ...s, content: { ...s.content, intro: g("intro") ?? "", items, placeholder: false } };
    }
    case "about": {
      const t = g("text");
      return t ? { ...s, content: { ...s.content, text: t, placeholder: false } } : s;
    }
    case "cta":
      return { ...s, content: { ...s.content, heading: g("heading") ?? s.content.heading, text: g("text") ?? s.content.text } };
    case "enquiryForm":
      return { ...s, content: { ...s.content, text: g("text") ?? s.content.text } };
    case "location": {
      // Copied as typed: contact details are facts, so the AI never writes them.
      const c = facts.contact;
      if (!c.phone && !c.email && !c.address) return s;
      return {
        ...s,
        content: {
          ...s.content,
          phone: c.phone || s.content.phone,
          email: c.email || s.content.email,
          address: c.address || s.content.address,
          placeholder: false,
        },
      };
    }
    default:
      return s;
  }
}
