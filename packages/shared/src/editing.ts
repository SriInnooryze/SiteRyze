import { defaultFormFields } from "./formFields";
import type { Page, Section, SectionType } from "./sections";

/** Names shown in the editor's "Add section" menu and section list. */
export const SECTION_LABELS: Record<SectionType, string> = {
  hero: "Banner",
  services: "List of items (services, classes, products)",
  about: "About / text",
  gallery: "Photo gallery",
  enquiryForm: "Enquiry form",
  testimonials: "Testimonials",
  faq: "FAQ",
  pricing: "Pricing / packages",
  stats: "Key numbers",
  cta: "Call to action",
  location: "Location & hours",
  team: "Team",
  steps: "Process steps",
};

const shortId = () => Math.random().toString(36).slice(2, 8);

/** A unique section id within a site, e.g. "gallery-k3f9a2". */
export function newSectionId(type: SectionType, taken: Iterable<string>): string {
  const used = new Set(taken);
  let id = `${type}-${shortId()}`;
  while (used.has(id)) id = `${type}-${shortId()}`;
  return id;
}

/**
 * A new, valid section with starter text. Marked `placeholder: true` so it is
 * hidden on the live site until the owner fills it in.
 */
export function newSection(type: SectionType, taken: Iterable<string>): Section {
  const id = newSectionId(type, taken);
  switch (type) {
    case "hero":
      return { type, id, content: { title: "Your headline", text: "", buttonText: "Contact us", imageId: null, placeholder: true } };
    case "services":
      return { type, id, content: { heading: "Our services", intro: "", items: [], placeholder: true } };
    case "about":
      return { type, id, content: { heading: "About us", text: "", highlights: [], placeholder: true } };
    case "gallery":
      return { type, id, content: { heading: "Gallery", images: [], placeholder: true } };
    case "enquiryForm":
      return { type, id, content: { heading: "Get in touch", text: "", fields: defaultFormFields(), buttonText: "Send enquiry" } };
    // Quotes, prices and numbers are facts: start empty, never with made-up examples.
    case "testimonials":
      return { type, id, content: { heading: "What our customers say", items: [], placeholder: true } };
    case "faq":
      return { type, id, content: { heading: "Frequently asked questions", intro: "", items: [], placeholder: true } };
    case "pricing":
      return { type, id, content: { heading: "Plans and pricing", intro: "", plans: [], placeholder: true } };
    case "stats":
      return { type, id, content: { heading: "", items: [], placeholder: true } };
    case "cta":
      return { type, id, content: { heading: "Ready to get started?", text: "", buttonText: "Contact us", buttonPage: "/contact", placeholder: true } };
    case "location":
      return { type, id, content: { heading: "Visit us", address: "", phone: "", email: "", hours: [], placeholder: true } };
    // Real people are facts: start with nobody.
    case "team":
      return { type, id, content: { heading: "Meet the team", intro: "", people: [], placeholder: true } };
    case "steps":
      return { type, id, content: { heading: "How it works", intro: "", items: [], placeholder: true } };
  }
}

/** Moves an item up (-1) or down (+1) in a copy of the array. */
export function moveItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= list.length) return list;
  const copy = list.slice();
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}

/** "Our Team & Coaches" -> "/our-team-coaches". Home is always "/". */
export function slugFor(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return `/${base || "page"}`;
}

/** Makes a page address unique and not reserved: /team, /team-2, /team-3 ... */
export function uniqueSlug(wanted: string, taken: Iterable<string>, reserved: string[]): string {
  const used = new Set([...taken, ...reserved]);
  if (!used.has(wanted)) return wanted;
  for (let n = 2; ; n++) {
    const candidate = `${wanted}-${n}`;
    if (!used.has(candidate)) return candidate;
  }
}

/** A new page with a starter banner, ready to edit. */
export function newPage(title: string, existing: { slug: string; sections: { id: string }[] }[], reserved: string[]): Page {
  const slug = uniqueSlug(slugFor(title), existing.map((p) => p.slug), reserved);
  const ids = existing.flatMap((p) => p.sections.map((s) => s.id));
  const banner = newSection("hero", ids);
  if (banner.type === "hero") banner.content.title = title;
  return { slug, title, seo: { title: "", description: "" }, sections: [banner] };
}
