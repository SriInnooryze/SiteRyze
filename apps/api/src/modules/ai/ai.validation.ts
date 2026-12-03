import { businessFactsSchema, siteContentSchema } from "@siteryze/shared";
import { z } from "zod";

export const draftParams = z.object({ id: z.string().min(1).max(40) });

export const draftSchema = z.object({
  facts: businessFactsSchema,
  /** The editor's current pages (may include unsaved edits). Defaults to the saved draft. */
  content: siteContentSchema.optional(),
});

export type DraftInput = z.infer<typeof draftSchema>;
