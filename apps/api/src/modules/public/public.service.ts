import { checkAnswers, normalizeContent, readLogoStyle, type FormField, type SiteContent } from "@siteryze/shared";
import { env } from "../../config/env";
import { AppError, notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { createRateLimiter } from "../../lib/rateLimit";
import { sendEnquiryAlert } from "../enquiries/enquiryAlerts";
import type { EnquiryInput } from "./public.validation";

async function loadPublished(subdomain: string) {
  const site = await prisma.site.findUnique({
    where: { subdomain },
    select: { id: true, businessId: true, name: true, theme: true, publishedVersionId: true, business: { select: { logoMediaId: true, logoStyle: true } } },
  });
  if (!site?.publishedVersionId) throw notFound("Site");
  const version = await prisma.siteVersion.findUnique({
    where: { id: site.publishedVersionId },
    select: { content: true, createdAt: true },
  });
  if (!version) throw notFound("Site");
  return { site, version, content: normalizeContent(version.content) as unknown as SiteContent };
}

/** What visitors get. Reads ONLY publishedVersionId, so drafts are never reachable here. */
export async function getPublishedSite(subdomain: string) {
  const { site, version, content } = await loadPublished(subdomain);
  return {
    name: site.name,
    theme: site.theme,
    logoMediaId: site.business.logoMediaId,
    logoStyle: readLogoStyle(site.business.logoStyle),
    content,
    publishedAt: version.createdAt,
  };
}

export const enquiryLimiter = createRateLimiter({ limit: env.ENQUIRY_RATE_LIMIT, windowMs: 10 * 60 * 1000 });

/** Finds the published form the visitor filled in, with fields in their current shape. */
function findForm(content: SiteContent, formId: string): FormField[] | null {
  for (const page of content.pages) {
    for (const s of page.sections) {
      // Content was normalized on load, so fields are always objects here.
      if (s.type === "enquiryForm" && s.id === formId) return s.content.fields as FormField[];
    }
  }
  return null;
}

/** Fields that also have their own column, so the inbox and search can use them. */
const COLUMN_IDS = ["name", "company", "message"] as const;

/**
 * A visitor's enquiry. The business is resolved from the subdomain, never from the
 * form, and every answer is checked against the owner's published field setup.
 */
export async function submitEnquiry(subdomain: string, input: EnquiryInput, ip: string) {
  const { site, content } = await loadPublished(subdomain);

  // Honeypot filled in: a bot. Pretend it worked so it does not retry.
  if (input.website) return { ok: true };

  const fields = findForm(content, input.formId);
  if (!fields) throw notFound("Form");

  const { values, errors, ok } = checkAnswers(fields, input.values);
  if (!ok) {
    const issues = Object.entries(errors).map(([path, message]) => ({ path, message }));
    throw new AppError(400, "INVALID_ENQUIRY", issues[0].message, issues);
  }

  if (!enquiryLimiter.allow(`${ip}|${subdomain}`)) {
    throw new AppError(429, "TOO_MANY_ENQUIRIES", "You have sent several messages already. Please try again in a few minutes.");
  }

  const str = (id?: string) => (id && typeof values[id] === "string" && values[id] ? (values[id] as string) : undefined);
  const email = fields.find((f) => f.type === "email" && str(f.id));
  const phone = fields.find((f) => f.type === "phone" && str(f.id));
  const mapped = new Set<string>([email?.id, phone?.id, ...COLUMN_IDS.filter((id) => fields.some((f) => f.id === id))].filter(Boolean) as string[]);

  // Everything else goes into `answers`, in the owner's field order, with the label shown at the time.
  const answers = fields
    .filter((f) => !mapped.has(f.id) && values[f.id] !== undefined && values[f.id] !== "")
    .map((f) => ({ label: f.label, value: f.type === "checkbox" ? (values[f.id] ? "Yes" : "No") : String(values[f.id]) }));

  const enquiry = await prisma.enquiry.create({
    select: { id: true },
    data: {
      businessId: site.businessId,
      siteId: site.id,
      name: str("name"),
      email: str(email?.id),
      phone: str(phone?.id),
      company: str("company"),
      message: str("message"),
      answers: answers.length ? answers : undefined,
    },
  });
  // Not awaited: the visitor never waits on the mail server, and a failed email
  // cannot fail an enquiry that is already saved in the inbox.
  void sendEnquiryAlert(enquiry.id);
  return { ok: true };
}
