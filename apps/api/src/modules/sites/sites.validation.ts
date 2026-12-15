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
  /** One of the layout's style directions; the first is used if left out. */
  directionKey: z.string().min(1).max(40).optional(),
});

export const saveDraftSchema = z.object({
  content: siteContentSchema,
  theme: themeSchema.optional(),
  /** Background save from the editor: may update the latest draft instead of adding a version. */
  autosave: z.boolean().optional(),
});

/**
 * Publishing names the exact draft the owner reviewed (its id and when it was last saved)
 * and their confirmation that they read it. If the draft changed since, nothing goes live.
 */
export const publishSchema = z.object({
  versionId: z.string().min(1).max(40),
  savedAt: z.string().datetime(),
  approved: z.literal(true, "Confirm you have read the site before publishing"),
});

export type PublishInput = z.infer<typeof publishSchema>;
export type CreateSiteInput = z.infer<typeof createSiteSchema>;
export type SaveDraftInput = z.infer<typeof saveDraftSchema>;

export const updateSiteSchema = z
  .object({
    name: z.string().trim().min(1, "Can't be empty").max(100).optional(),
    subdomain: subdomainSchema.optional(),
    /** Email the owner about new enquiries. */
    alertsEnabled: z.boolean().optional(),
    /** Where alerts go; empty or null = the owners' sign-in emails. */
    alertEmail: z
      .string()
      .trim()
      .toLowerCase()
      .max(200)
      .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email or leave it empty")
      .nullable()
      .optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), "Nothing to change");

export const duplicateSiteSchema = z.object({
  name: z.string().trim().min(1, "Can't be empty").max(100),
  subdomain: subdomainSchema,
});

/** Deleting asks for the site's web address, typed out, as a guard against slips. */
export const deleteSiteSchema = z.object({ confirmSubdomain: z.string().trim().toLowerCase().max(40) });

export const addressCheckQuery = z.object({
  subdomain: z.string().max(60),
  /** When renaming, the site's own current address counts as available. */
  siteId: z.string().max(40).optional(),
});

export type UpdateSiteInput = z.infer<typeof updateSiteSchema>;
export type DuplicateSiteInput = z.infer<typeof duplicateSiteSchema>;
