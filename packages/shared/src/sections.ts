import { z } from "zod";
import { formFieldsSchema, normalizeFields } from "./formFields";

/**
 * Section schemas: the contract between the AI, the editor and the renderer.
 * The AI (Stage 2) must return JSON that passes these schemas. The renderer
 * only knows how to draw these types, so no raw HTML or scripts are ever stored.
 *
 * `placeholder: true` marks content the owner still has to supply (we never
 * invent facts). The editor shows it as "Add your ..."; the public site hides it.
 */

const text = (max: number) => z.string().trim().max(max);
const placeholder = z.boolean().optional();
const sectionId = z.string().min(1).max(40);

export const heroSection = z.object({
  type: z.literal("hero"),
  id: sectionId,
  content: z.object({
    title: text(120).min(1, "Can't be empty"),
    text: text(400),
    buttonText: text(40),
    imageId: z.string().max(40).nullable().optional(),
    placeholder,
  }),
});

export const servicesSection = z.object({
  type: z.literal("services"),
  id: sectionId,
  content: z.object({
    heading: text(80).min(1, "Can't be empty"),
    intro: text(400),
    items: z
      .array(z.object({ title: text(80).min(1, "Can't be empty"), description: text(300) }))
      .max(12),
    placeholder,
  }),
});

export const aboutSection = z.object({
  type: z.literal("about"),
  id: sectionId,
  content: z.object({
    heading: text(80).min(1, "Can't be empty"),
    text: text(2000),
    highlights: z.array(text(120)).max(6),
    placeholder,
  }),
});

export const gallerySection = z.object({
  type: z.literal("gallery"),
  id: sectionId,
  content: z.object({
    heading: text(80).min(1, "Can't be empty"),
    images: z
      .array(z.object({ imageId: z.string().max(40), caption: text(120) }))
      .max(24),
    placeholder,
  }),
});

export const enquiryFormSection = z.object({
  type: z.literal("enquiryForm"),
  id: sectionId,
  content: z.object({
    heading: text(80).min(1, "Can't be empty"),
    text: text(300),
    /** Owner-defined fields; old string lists are converted automatically. */
    fields: formFieldsSchema,
    buttonText: text(40).min(1, "Can't be empty"),
    placeholder,
  }),
});

const heading = text(80).min(1, "Can't be empty");

/** Customer quotes. Facts: the starter is empty and hidden until the owner adds real ones. */
export const testimonialsSection = z.object({
  type: z.literal("testimonials"),
  id: sectionId,
  content: z.object({
    heading,
    items: z.array(z.object({ quote: text(400).min(1, "Can't be empty"), name: text(80).min(1, "Can't be empty"), role: text(80) })).max(9),
    placeholder,
  }),
});

export const faqSection = z.object({
  type: z.literal("faq"),
  id: sectionId,
  content: z.object({
    heading,
    intro: text(300),
    items: z.array(z.object({ question: text(160).min(1, "Can't be empty"), answer: text(800) })).max(15),
    placeholder,
  }),
});

/** Plans or packages. Prices are facts, so the starter has none. */
export const pricingSection = z.object({
  type: z.literal("pricing"),
  id: sectionId,
  content: z.object({
    heading,
    intro: text(300),
    plans: z
      .array(
        z.object({
          name: text(60).min(1, "Can't be empty"),
          price: text(30),
          period: text(30),
          features: z.array(text(100)).max(8),
          highlighted: z.boolean(),
          buttonText: text(30),
        }),
      )
      .max(4),
    placeholder,
  }),
});

/** Key numbers, e.g. "25+ / years in business". */
export const statsSection = z.object({
  type: z.literal("stats"),
  id: sectionId,
  content: z.object({
    heading: text(80),
    items: z.array(z.object({ value: text(20).min(1, "Can't be empty"), label: text(60).min(1, "Can't be empty") })).max(4),
    placeholder,
  }),
});

const pageLink = z.string().max(60).regex(/^\/[a-z0-9-]*$/, "Pick one of your pages");

/** A bold strip that sends visitors to another page (usually Contact). */
export const ctaSection = z.object({
  type: z.literal("cta"),
  id: sectionId,
  content: z.object({
    heading,
    text: text(300),
    buttonText: text(40).min(1, "Can't be empty"),
    buttonPage: pageLink,
    placeholder,
  }),
});

/** Address, phone, email and opening hours. */
export const locationSection = z.object({
  type: z.literal("location"),
  id: sectionId,
  content: z.object({
    heading,
    address: text(300),
    phone: text(30),
    email: z.string().trim().max(200).refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email or leave it empty"),
    hours: z.array(z.object({ days: text(40).min(1, "Can't be empty"), time: text(40) })).max(7),
    placeholder,
  }),
});

/** People: coaches, trainers, engineers, partners. Real people are facts, so the starter is empty. */
export const teamSection = z.object({
  type: z.literal("team"),
  id: sectionId,
  content: z.object({
    heading,
    intro: text(300),
    people: z
      .array(
        z.object({
          name: text(80).min(1, "Can't be empty"),
          role: text(80),
          bio: text(300),
          imageId: z.string().max(40).nullable().optional(),
        }),
      )
      .max(12),
    placeholder,
  }),
});

/** How working together goes, as numbered steps: "1 Visit, 2 Quote, 3 Install". */
export const stepsSection = z.object({
  type: z.literal("steps"),
  id: sectionId,
  content: z.object({
    heading,
    intro: text(300),
    items: z.array(z.object({ title: text(80).min(1, "Can't be empty"), description: text(300) })).max(8),
    placeholder,
  }),
});

export const sectionSchema = z.discriminatedUnion("type", [
  heroSection,
  servicesSection,
  aboutSection,
  gallerySection,
  enquiryFormSection,
  testimonialsSection,
  faqSection,
  pricingSection,
  statsSection,
  ctaSection,
  locationSection,
  teamSection,
  stepsSection,
]);

export const SECTION_TYPES = ["hero", "services", "about", "gallery", "stats", "testimonials", "pricing", "faq", "cta", "location", "team", "steps", "enquiryForm"] as const;

/** Page addresses the platform uses itself (API calls, live-site route, Next.js assets). */
export const RESERVED_SLUGS = ["/api", "/s", "/_next"];
export const MAX_PAGES = 10;

export const pageSchema = z.object({
  slug: z
    .string()
    .max(60)
    .regex(/^\/[a-z0-9-]*$/, "Page address must look like /about (lowercase letters, numbers, hyphens)")
    .refine((s) => !RESERVED_SLUGS.includes(s), "That page address is reserved. Pick another."),
  title: text(60).min(1, "Can't be empty"),
  seo: z.object({
    title: text(70),
    description: text(160),
    /** Image shown when the page is shared on WhatsApp, LinkedIn, Facebook. Falls back to the banner photo, then the logo. */
    image: z.string().max(40).nullable().optional(),
  }),
  sections: z.array(sectionSchema).max(30),
});

export const siteContentSchema = z
  .object({ pages: z.array(pageSchema).min(1).max(MAX_PAGES, `A site can have up to ${MAX_PAGES} pages`) })
  .superRefine((content, ctx) => {
    const slugs = content.pages.map((p) => p.slug);
    if (new Set(slugs).size !== slugs.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Page slugs must be unique", path: ["pages"] });
    }
    if (!slugs.includes("/")) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "A site needs a home page (/)", path: ["pages"] });
    }
  });

export const themeSchema = z.object({
  primary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  font: z.enum(["sans", "serif"]),
  corners: z.enum(["rounded", "square"]),
  /** Banner look: light with a photo beside the text, a full-width photo, or a solid colour band. */
  hero: z.enum(["split", "photo", "band"]).optional(),
});

export const HERO_STYLES = ["split", "photo", "band"] as const;

export type Section = z.infer<typeof sectionSchema>;
export type SectionType = Section["type"];
export type Page = z.infer<typeof pageSchema>;
export type SiteContent = z.infer<typeof siteContentSchema>;
export type Theme = z.infer<typeof themeSchema>;

/**
 * Brings stored content up to date before the editor or renderer sees it
 * (e.g. old enquiry forms stored fields as plain names). Safe to run twice.
 */
export function normalizeContent<T>(content: T): T {
  const c = content as { pages?: { sections?: { type?: string; content?: { fields?: unknown } }[] }[] };
  if (!c?.pages) return content;
  return {
    ...c,
    pages: c.pages.map((p) => ({
      ...p,
      sections: (p.sections ?? []).map((s) => (s.type === "enquiryForm" && s.content ? { ...s, content: { ...s.content, fields: normalizeFields(s.content.fields) } } : s)),
    })),
  } as T;
}
