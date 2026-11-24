import { z } from "zod";

export const subdomainParams = z.object({ subdomain: z.string().trim().toLowerCase().min(1).max(32) });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

/**
 * What a visitor can send. `website` is a honeypot: the form hides it from people,
 * so only bots fill it in.
 */
export const enquirySchema = z
  .object({
    name: optionalText(100),
    email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200).optional().or(z.literal("").transform(() => undefined)),
    phone: z
      .string()
      .trim()
      .max(30)
      .regex(/^[0-9+()\-.\s]*$/, "Enter a valid phone number")
      .optional()
      .transform((v) => (v ? v : undefined)),
    company: optionalText(120),
    message: optionalText(2000),
    website: z.string().max(200).optional(),
  })
  .refine((e) => e.email || e.phone, { message: "Add an email or phone number so we can reply", path: ["email"] });

export type EnquiryInput = z.infer<typeof enquirySchema>;
