import { siteContentSchema, themeSchema } from "@siteryze/shared";
import { z } from "zod";

const RESERVED = new Set(["www", "app", "api", "admin", "mail", "static", "cdn", "preview"]);

export const subdomainSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/, "Use 3–32 letters, numbers or hyphens")
  .refine((s) => !RESERVED.has(s), "That name is reserved");

export const siteIdParams = z.object({ id: z.string().min(1).max(40) });
export const versionParams = siteIdParams.extend({ versionId: z.string().min(1).max(40) });

export const createSiteSchema = z.object({
  name: z.string().trim().min(1).max(100),
  subdomain: subdomainSchema,
  layoutKey: z.string().min(1).max(60),
});

export const saveDraftSchema = z.object({
  content: siteContentSchema,
  theme: themeSchema.optional(),
  /** Background save from the editor: may update the latest draft instead of adding a version. */
  autosave: z.boolean().optional(),
});

export type CreateSiteInput = z.infer<typeof createSiteSchema>;
export type SaveDraftInput = z.infer<typeof saveDraftSchema>;
