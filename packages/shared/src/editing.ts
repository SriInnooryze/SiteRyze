import type { Section, SectionType } from "./sections";

/** Names shown in the editor's "Add section" menu and section list. */
export const SECTION_LABELS: Record<SectionType, string> = {
  hero: "Banner",
  services: "List of items (services, classes, products)",
  about: "About / text",
  gallery: "Photo gallery",
  enquiryForm: "Enquiry form",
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
      return { type, id, content: { heading: "Get in touch", text: "", fields: ["name", "email", "message"], buttonText: "Send enquiry" } };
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
