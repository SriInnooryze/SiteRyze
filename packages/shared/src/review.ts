import { SECTION_LABELS } from "./editing";
import type { Section, SectionType, SiteContent } from "./sections";
import { pageSeo, SEO_LIMITS } from "./seo";

/**
 * The "Review and publish" summary: what visitors will see, what stays hidden, and
 * which sections make factual claims the owner must confirm. It never blocks
 * publishing by itself (the schema already rejects broken content); the owner's
 * approval does.
 */

/** Sections that state facts about the business. The AI never writes these; the owner vouches for them. */
export const FACT_SECTION_TYPES: SectionType[] = ["testimonials", "stats", "pricing", "team", "location"];

export interface ReviewNote {
  /** "warn" is worth fixing first; "info" is just so the owner knows. */
  level: "warn" | "info";
  slug: string;
  sectionId?: string;
  text: string;
}

export interface PageReview {
  slug: string;
  title: string;
  /** Sections visitors will see. */
  visible: number;
  /** Sections still waiting for the owner's info; hidden on the live site. */
  hidden: { id: string; type: SectionType; label: string }[];
}

export interface FactSection {
  slug: string;
  pageTitle: string;
  sectionId: string;
  type: SectionType;
  label: string;
}

export interface SiteReview {
  pages: PageReview[];
  notes: ReviewNote[];
  facts: FactSection[];
}

/** False for placeholders and for lists with nothing in them: the live site hides both. */
export function showsOnLiveSite(s: Section): boolean {
  if (s.content.placeholder) return false;
  switch (s.type) {
    case "testimonials":
    case "stats":
    case "faq":
    case "steps":
      return s.content.items.length > 0;
    case "pricing":
      return s.content.plans.length > 0;
    case "team":
      return s.content.people.length > 0;
    default:
      return true;
  }
}

export function reviewSite(content: SiteContent, opts: { siteName: string; logoMediaId: string | null }): SiteReview {
  const pages: PageReview[] = [];
  const notes: ReviewNote[] = [];
  const facts: FactSection[] = [];
  const thin: { slug: string; title: string }[] = [];

  for (const page of content.pages) {
    const shown = page.sections.filter(showsOnLiveSite);
    const hidden = page.sections.filter((s) => !showsOnLiveSite(s)).map((s) => ({ id: s.id, type: s.type, label: SECTION_LABELS[s.type] }));
    pages.push({ slug: page.slug, title: page.title, visible: shown.length, hidden });

    if (shown.length === 0) {
      notes.push({ level: "warn", slug: page.slug, text: `“${page.title}” will look empty: every section on it still needs your info.` });
    }
    if (page.slug === "/" && !shown.some((s) => s.type === "hero")) {
      notes.push({ level: "warn", slug: page.slug, text: "Your home page has no banner, so visitors see no main headline." });
    }
    if (pageSeo(opts.siteName, page, opts.logoMediaId).description.length < SEO_LIMITS.descriptionMin) {
      thin.push({ slug: page.slug, title: page.title });
    }
    for (const s of shown) {
      if (FACT_SECTION_TYPES.includes(s.type)) facts.push({ slug: page.slug, pageTitle: page.title, sectionId: s.id, type: s.type, label: SECTION_LABELS[s.type] });
    }
  }

  if (!content.pages.some((p) => p.sections.some((s) => s.type === "enquiryForm" && showsOnLiveSite(s)))) {
    notes.unshift({ level: "warn", slug: "/", text: "There is no enquiry form, so visitors can't send you a message." });
  }

  if (thin.length > 0) {
    const names = thin.map((t) => `“${t.title}”`);
    const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
    notes.push({ level: "info", slug: thin[0].slug, text: `${list} ${thin.length === 1 ? "has" : "have"} little text for Google to show under the title. Add a search description in page settings.` });
  }

  return { pages, notes, facts };
}
