import { STARTER_SEO_TEXT } from "./layouts";
import type { Page, SiteContent } from "./sections";

/**
 * SEO and social-sharing decisions in one place, used by the live site (meta tags)
 * and the editor (previews and checklist), so the editor shows what Google and
 * WhatsApp will really see.
 */

export const SEO_LIMITS = { titleMax: 60, descriptionMin: 50, descriptionMax: 160 };

const clip = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`);

/** First piece of real text on the page, used when the owner wrote no description. */
function firstText(page: Page): string {
  for (const s of page.sections) {
    if (s.content.placeholder) continue;
    if (s.type === "hero" && s.content.text) return s.content.text;
    if ((s.type === "services" || s.type === "faq" || s.type === "pricing" || s.type === "steps" || s.type === "team") && s.content.intro) return s.content.intro;
    if (s.type === "about" && s.content.text) return s.content.text;
  }
  return "";
}

/** The image a page shares: chosen image, else its banner photo, else the first gallery photo, else the logo. */
export function shareImageId(page: Page, logoMediaId: string | null): string | null {
  if (page.seo.image) return page.seo.image;
  for (const s of page.sections) {
    if (s.content.placeholder) continue;
    if (s.type === "hero" && s.content.imageId) return s.content.imageId;
    if (s.type === "gallery" && s.content.images[0]?.imageId) return s.content.images[0].imageId;
  }
  return logoMediaId;
}

/** The owner's own description, ignoring instruction text old layouts stored there. */
export const writtenDescription = (page: Page) => (STARTER_SEO_TEXT.has(page.seo.description) ? "" : page.seo.description);

export function pageSeo(siteName: string, page: Page, logoMediaId: string | null) {
  const title = page.seo.title || (page.slug === "/" ? siteName : `${page.title} | ${siteName}`);
  const description = writtenDescription(page) || clip(firstText(page).replace(/\s+/g, " ").trim(), SEO_LIMITS.descriptionMax);
  return { title, description, imageId: shareImageId(page, logoMediaId) };
}

export interface SeoCheck {
  ok: boolean;
  label: string;
  tip: string;
}

/** A plain-language checklist for one page. */
export function seoChecklist(siteName: string, content: SiteContent, page: Page, logoMediaId: string | null): SeoCheck[] {
  const { title, description, imageId } = pageSeo(siteName, page, logoMediaId);
  const hero = page.sections.find((s) => s.type === "hero" && !s.content.placeholder);
  const sameTitle = content.pages.filter((p) => pageSeo(siteName, p, logoMediaId).title === title).length > 1;
  const visible = page.sections.filter((s) => !s.content.placeholder).length;

  return [
    {
      ok: Boolean(page.seo.title) && title.length <= SEO_LIMITS.titleMax,
      label: "Search title written",
      tip: page.seo.title ? `Keep it under ${SEO_LIMITS.titleMax} characters so Google shows all of it.` : "Write one that says what this page offers and where.",
    },
    {
      ok: description.length >= SEO_LIMITS.descriptionMin,
      label: "Search description",
      tip: writtenDescription(page) ? `Aim for ${SEO_LIMITS.descriptionMin}–${SEO_LIMITS.descriptionMax} characters.` : "Google shows this under your title. Write a sentence or two.",
    },
    { ok: !sameTitle, label: "Title differs from your other pages", tip: "Each page should have its own title so Google can tell them apart." },
    { ok: Boolean(hero), label: "Page has a main headline", tip: "Add or fill in a Banner section: its headline is the page's main heading." },
    { ok: Boolean(imageId), label: "Image for social sharing", tip: "Choose a share image, add a banner photo, or upload your logo." },
    { ok: visible > 0, label: "Page has visible content", tip: "Sections still marked “needs info” are hidden from visitors and Google." },
  ];
}

/**
 * Google "structured data" describing the business, from the site's own content.
 * Only facts the owner entered are included; nothing is guessed.
 */
export function businessStructuredData(opts: { siteName: string; url: string; logoUrl: string | null; content: SiteContent }) {
  const data: Record<string, unknown> = { "@context": "https://schema.org", "@type": "LocalBusiness", name: opts.siteName, url: opts.url };
  if (opts.logoUrl) {
    data.logo = opts.logoUrl;
    data.image = opts.logoUrl;
  }
  for (const page of opts.content.pages) {
    for (const s of page.sections) {
      if (s.type !== "location" || s.content.placeholder) continue;
      if (s.content.phone) data.telephone = s.content.phone;
      if (s.content.email) data.email = s.content.email;
      if (s.content.address) data.address = { "@type": "PostalAddress", streetAddress: s.content.address.replace(/\s*\n\s*/g, ", ") };
      return data;
    }
  }
  return data;
}
