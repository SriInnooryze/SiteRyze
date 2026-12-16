import { z } from "zod";
import { ownerText, unsupportedClaims, type BusinessFacts } from "./aiDraft";
import type { Section } from "./sections";

/**
 * Stage 3: edit by chat ("make this shorter").
 *
 * The owner asks for a change to ONE section. Only its wording may change:
 * headings, intros, banner and button text, card and step descriptions. Facts
 * (quotes, prices, FAQ answers, team bios, numbers, contact details) are never
 * sent. Every new piece of text goes through the same fact guard as the first
 * draft, with the owner's instruction counted as something the owner told us.
 * The API returns the changes; the editor shows them before and after, and only
 * applies them when the owner says so, as one undoable step.
 */

export const REWRITE_INSTRUCTION_MAX = 300;

/** One piece of text the AI may rewrite. `key` is its path inside section.content. */
export interface RewriteField {
  key: string;
  label: string;
  maxLength: number;
  current: string;
  /** Required fields keep their old text if the AI returns nothing. */
  required: boolean;
}

export interface RewriteRequest {
  business: { name: string; type: "B2B" | "B2C"; industry: string | null };
  facts: BusinessFacts;
  instruction: string;
  page: string;
  sectionType: Section["type"];
  fields: Omit<RewriteField, "required">[];
}

export const rewriteReplySchema = z.object({
  fields: z.record(z.string(), z.string()),
  /** Something to tell the owner, e.g. what practice mode cannot do. */
  note: z.string().max(500).default(""),
  usage: z.object({ inputTokens: z.number().int().min(0), outputTokens: z.number().int().min(0) }),
  provider: z.string(),
  model: z.string(),
  practice: z.boolean(),
});
export type RewriteReply = z.infer<typeof rewriteReplySchema>;

export interface RewriteChange {
  key: string;
  label: string;
  before: string;
  after: string;
}

/** The wording fields of a section, in the order the owner sees them. Empty for fact-only sections. */
export function rewriteFields(section: Section): RewriteField[] {
  const out: RewriteField[] = [];
  const add = (key: string, label: string, maxLength: number, current: string, required = false) =>
    out.push({ key, label, maxLength, current, required });

  switch (section.type) {
    case "hero":
      add("title", "Headline", 120, section.content.title, true);
      add("text", "Text", 400, section.content.text);
      add("buttonText", "Button", 40, section.content.buttonText);
      break;
    case "services":
      add("heading", "Heading", 80, section.content.heading, true);
      add("intro", "Intro", 400, section.content.intro);
      // Titles are the owner's own names for what they sell; only descriptions are reworded.
      section.content.items.forEach((item, i) => add(`items.${i}.description`, `${item.title}: description`, 300, item.description));
      break;
    case "steps":
      add("heading", "Heading", 80, section.content.heading, true);
      add("intro", "Intro", 300, section.content.intro);
      section.content.items.forEach((item, i) => {
        add(`items.${i}.title`, `Step ${i + 1}: title`, 80, item.title, true);
        add(`items.${i}.description`, `Step ${i + 1}: description`, 300, item.description);
      });
      break;
    case "about":
      add("heading", "Heading", 80, section.content.heading, true);
      add("text", "Text", 2000, section.content.text);
      break;
    case "cta":
      add("heading", "Heading", 80, section.content.heading, true);
      add("text", "Text", 300, section.content.text);
      add("buttonText", "Button", 40, section.content.buttonText, true);
      break;
    case "enquiryForm":
      add("heading", "Heading", 80, section.content.heading, true);
      add("text", "Text", 300, section.content.text);
      add("buttonText", "Button", 40, section.content.buttonText, true);
      break;
    case "faq":
    case "team":
    case "pricing":
      // The answers, people and prices are facts; only the framing text is wording.
      add("heading", "Heading", 80, section.content.heading, true);
      add("intro", "Intro", 300, section.content.intro);
      break;
    case "testimonials":
    case "gallery":
      add("heading", "Heading", 80, section.content.heading, true);
      break;
    default:
      break;
  }
  return out;
}

/** Sets one rewrite field (`"text"`, `"items.2.description"`) on a copy of the section. */
export function setRewriteField(section: Section, key: string, value: string): Section {
  const copy = structuredClone(section);
  const path = key.split(".");
  let node: Record<string, unknown> = copy.content as unknown as Record<string, unknown>;
  for (const step of path.slice(0, -1)) {
    const next = node[step];
    if (!next || typeof next !== "object") return section;
    node = next as Record<string, unknown>;
  }
  const last = path[path.length - 1];
  if (typeof node[last] !== "string") return section;
  node[last] = value;
  // Once the owner has had text written for it, a starter section counts as theirs.
  if ("placeholder" in copy.content && value) (copy.content as { placeholder?: boolean }).placeholder = false;
  return copy;
}

/** Every piece of text in the section, so numbers the owner already wrote there stay allowed. */
function sectionText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(sectionText).join("\n");
  if (value && typeof value === "object") return Object.values(value).map(sectionText).join("\n");
  return "";
}

const clean = (v: unknown, max: number) =>
  typeof v === "string"
    ? v
        .replace(/<[^>]*>/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";

/**
 * Checks the AI's reply field by field. Returns only real changes that pass the fact
 * guard, and the ones thrown away with the reason.
 */
export function checkRewrite(
  section: Section,
  businessName: string,
  facts: BusinessFacts,
  instruction: string,
  reply: Pick<RewriteReply, "fields">,
): { changes: RewriteChange[]; skipped: { label: string; reason: string }[] } {
  const source = [ownerText(businessName, facts), sectionText(section.content), instruction].join("\n");
  const changes: RewriteChange[] = [];
  const skipped: { label: string; reason: string }[] = [];
  for (const field of rewriteFields(section)) {
    const after = clean(reply.fields[field.key], field.maxLength);
    if (!after || after === field.current) continue;
    const problems = unsupportedClaims(after, source);
    if (problems.length) {
      skipped.push({ label: field.label, reason: `mentioned ${problems.join(", ")} that you did not give us` });
      continue;
    }
    changes.push({ key: field.key, label: field.label, before: field.current, after });
  }
  return { changes, skipped };
}
