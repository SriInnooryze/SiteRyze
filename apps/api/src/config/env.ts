import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().default(900),
  REFRESH_TOKEN_DAYS: z.coerce.number().default(7),
  BCRYPT_ROUNDS: z.coerce.number().min(4).max(15).default(12),
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  // Which proxies to trust for the visitor's IP (used by every rate limit).
  // "loopback" when the website runs on the same machine; a number of hops (e.g. 1)
  // behind a host's load balancer such as Render. A wrong value lumps all visitors together.
  TRUST_PROXY: z
    .string()
    .default("loopback")
    .transform((v) => (/^\d+$/.test(v) ? Number(v) : v === "true" ? true : v === "false" ? false : v)),
  // Shared with the website (apps/web PROXY_SECRET). When set, the API refuses any request
  // that does not come through the website. Leave empty on a laptop.
  PROXY_SECRET: z.string().min(32, "PROXY_SECRET must be at least 32 characters").optional().or(z.literal("").transform(() => undefined)),
  // Photo storage: "local" (UPLOAD_DIR on this server) or "supabase" (a private Storage bucket).
  STORAGE_DRIVER: z.enum(["local", "supabase"]).default("local"),
  UPLOAD_DIR: z.string().default("./uploads"),
  SUPABASE_URL: z.string().url().optional().or(z.literal("").transform(() => undefined)),
  // The service_role key: server only, never in the website or in git.
  SUPABASE_SERVICE_KEY: z.string().optional(),
  SUPABASE_BUCKET: z.string().default("media"),
  MAX_UPLOAD_MB: z.coerce.number().default(5),
  // Enquiries one visitor (IP) may send to one site per 10 minutes.
  ENQUIRY_RATE_LIMIT: z.coerce.number().min(1).default(5),
  // Sign-in protection: failed attempts allowed per email and per IP in 15 minutes,
  // and new accounts per IP per hour.
  LOGIN_FAILS_PER_EMAIL: z.coerce.number().int().min(1).default(10),
  LOGIN_FAILS_PER_IP: z.coerce.number().int().min(1).default(50),
  SIGNUPS_PER_IP_PER_HOUR: z.coerce.number().int().min(1).default(10),
  // LeadRyze CRM branding import. Leave empty until the endpoint is confirmed.
  LEADRYZE_API_URL: z.string().url().optional().or(z.literal("").transform(() => undefined)),
  LEADRYZE_API_KEY: z.string().optional(),
  LEADRYZE_LOGO_PATH: z.string().default("/api/internal/tenants/:tenantId/branding/logo"),
  // AI draft (Stage 2): the Python service in services/ai. Empty URL = AI drafts switched off.
  AI_SERVICE_URL: z.string().url().optional().or(z.literal("").transform(() => undefined)),
  AI_SERVICE_KEY: z.string().optional(),
  // Cost limits per business. Drafts per rolling 24 hours, tokens per rolling 30 days.
  AI_DRAFTS_PER_DAY: z.coerce.number().int().min(0).default(5),
  // Chat edits ("make this shorter") are small, so more are allowed.
  AI_REWRITES_PER_DAY: z.coerce.number().int().min(0).default(40),
  AI_MONTHLY_TOKEN_LIMIT: z.coerce.number().int().min(0).default(200_000),
  // Email (enquiry alerts). "console" prints emails in this terminal; "smtp" sends them.
  MAIL_DRIVER: z.enum(["console", "smtp"]).default("console"),
  // e.g. smtps://USER:PASSWORD@email-smtp.ap-south-1.amazonaws.com:465
  SMTP_URL: z.string().optional(),
  // e.g. "SiteRyze <alerts@siteryze.com>". Must be an address the provider lets you send from.
  MAIL_FROM: z.string().optional(),
});

export const env = envSchema
  .superRefine((e, ctx) => {
    if (e.STORAGE_DRIVER === "supabase" && (!e.SUPABASE_URL || !e.SUPABASE_SERVICE_KEY)) {
      ctx.addIssue({ code: "custom", path: ["STORAGE_DRIVER"], message: "STORAGE_DRIVER=supabase needs SUPABASE_URL and SUPABASE_SERVICE_KEY" });
    }
  })
  .parse(process.env);
export const isProd = env.NODE_ENV === "production";
