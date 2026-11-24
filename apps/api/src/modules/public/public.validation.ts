import { z } from "zod";

export const subdomainParams = z.object({ subdomain: z.string().trim().toLowerCase().min(1).max(32) });

/**
 * What a visitor sends: which form, and an answer per field id. The answers are
 * checked against that form's published field definitions in the service.
 * `website` is a honeypot: hidden from people, so only bots fill it in.
 */
export const enquirySchema = z.object({
  formId: z.string().min(1).max(40),
  values: z
    .record(z.string().max(40), z.union([z.string().max(2000), z.boolean()]))
    .refine((v) => Object.keys(v).length <= 30, "Too many fields"),
  website: z.string().max(200).optional(),
});

export type EnquiryInput = z.infer<typeof enquirySchema>;
