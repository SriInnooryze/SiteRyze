import { env } from "../../config/env";
import { AppError, notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { createRateLimiter } from "../../lib/rateLimit";
import type { EnquiryInput } from "./public.validation";

/** What visitors get. Reads ONLY publishedVersionId, so drafts are never reachable here. */
export async function getPublishedSite(subdomain: string) {
  const site = await prisma.site.findUnique({
    where: { subdomain },
    select: { name: true, theme: true, publishedVersionId: true, business: { select: { logoMediaId: true } } },
  });
  if (!site?.publishedVersionId) throw notFound("Site");
  const version = await prisma.siteVersion.findUnique({
    where: { id: site.publishedVersionId },
    select: { content: true, createdAt: true },
  });
  if (!version) throw notFound("Site");
  return {
    name: site.name,
    theme: site.theme,
    logoMediaId: site.business.logoMediaId,
    content: version.content,
    publishedAt: version.createdAt,
  };
}

export const enquiryLimiter = createRateLimiter({ limit: env.ENQUIRY_RATE_LIMIT, windowMs: 10 * 60 * 1000 });

/**
 * A visitor's enquiry. The business is resolved from the subdomain, never from
 * the form, so a visitor cannot file an enquiry against another business.
 */
export async function submitEnquiry(subdomain: string, input: EnquiryInput, ip: string) {
  const site = await prisma.site.findUnique({ where: { subdomain }, select: { id: true, businessId: true, publishedVersionId: true } });
  if (!site?.publishedVersionId) throw notFound("Site");

  // Honeypot filled in: a bot. Pretend it worked so it does not retry.
  if (input.website) return { ok: true };

  if (!enquiryLimiter.allow(`${ip}|${subdomain}`)) {
    throw new AppError(429, "TOO_MANY_ENQUIRIES", "You have sent several messages already. Please try again in a few minutes.");
  }

  await prisma.enquiry.create({
    data: {
      businessId: site.businessId,
      siteId: site.id,
      name: input.name,
      email: input.email,
      phone: input.phone,
      company: input.company,
      message: input.message,
    },
  });
  // Email notification to the owner is still an open decision (see README).
  return { ok: true };
}
