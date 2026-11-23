import { z } from "zod";

const email = z.string().trim().toLowerCase().email().max(200);
const password = z.string().min(8, "Password must be at least 8 characters").max(128);

export const registerSchema = z.object({
  businessName: z.string().trim().min(2).max(100),
  businessType: z.enum(["B2B", "B2C"]),
  industry: z.string().trim().max(80).optional(),
  name: z.string().trim().min(1).max(100),
  email,
  password,
});

export const loginSchema = z.object({ email, password: z.string().min(1).max(128) });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
