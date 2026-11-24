import { z } from "zod";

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

export const ENQUIRY_FIELDS = ["name", "email", "phone", "company", "message"] as const;

export const enquiryFormSection = z.object({
  type: z.literal("enquiryForm"),
  id: sectionId,
  content: z.object({
    heading: text(80).min(1, "Can't be empty"),
    text: text(300),
    fields: z
      .array(z.enum(ENQUIRY_FIELDS))
      .min(1)
      .refine((f) => f.includes("email") || f.includes("phone"), {
        message: "An enquiry form needs an email or phone field",
      }),
    buttonText: text(40).min(1, "Can't be empty"),
    placeholder,
  }),
});

export const sectionSchema = z.discriminatedUnion("type", [
  heroSection,
  servicesSection,
  aboutSection,
  gallerySection,
  enquiryFormSection,
]);

export const SECTION_TYPES = ["hero", "services", "about", "gallery", "enquiryForm"] as const;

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
  seo: z.object({ title: text(70), description: text(160) }),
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
});

export type Section = z.infer<typeof sectionSchema>;
export type SectionType = Section["type"];
export type Page = z.infer<typeof pageSchema>;
export type SiteContent = z.infer<typeof siteContentSchema>;
export type Theme = z.infer<typeof themeSchema>;
