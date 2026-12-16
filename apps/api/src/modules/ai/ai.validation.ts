import { businessFactsSchema, REWRITE_INSTRUCTION_MAX, sectionSchema, siteContentSchema } from "@siteryze/shared";
import { z } from "zod";

export const draftParams = z.object({ id: z.string().min(1).max(40) });

export const draftSchema = z.object({
  facts: businessFactsSchema,
  /** The editor's current pages (may include unsaved edits). Defaults to the saved draft. */
  content: siteContentSchema.optional(),
});

export type DraftInput = z.infer<typeof draftSchema>;

export const rewriteSchema = z.object({
  /** The section as it is in the editor now (may include unsaved edits). */
  section: sectionSchema,
  /** The page's title, for context. */
  page: z.string().trim().max(60).default(""),
  instruction: z.string().trim().min(2, "Tell us what to change").max(REWRITE_INSTRUCTION_MAX, `Keep it under ${REWRITE_INSTRUCTION_MAX} characters`),
});

export type RewriteInput = z.infer<typeof rewriteSchema>;
