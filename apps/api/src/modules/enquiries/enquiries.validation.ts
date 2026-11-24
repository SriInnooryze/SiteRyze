import { z } from "zod";

export const enquiryIdParams = z.object({ id: z.string().min(1).max(40) });

export const listEnquiriesQuery = z.object({
  siteId: z.string().max(40).optional(),
  unread: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const markReadSchema = z.object({ read: z.boolean() });
