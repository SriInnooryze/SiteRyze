import { env } from "../../config/env";
import { AppError, badRequest, notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { createRateLimiter } from "../../lib/rateLimit";
import { getMailer, type Mail } from "../../mail";

/**
 * "You have a new enquiry" emails to the business owner.
 *
 * Everything in an enquiry was typed by a stranger, so it is escaped for HTML,
 * kept out of the subject's line breaks, and only used as Reply-To when it is a
 * plain email address. A failed email never fails the enquiry: it is already
 * saved and visible in the inbox.
 */

type AlertSite = { id: string; businessId: string; name: string; subdomain: string; alertsEnabled: boolean; alertEmail: string | null };

/** The site's alert address, or every owner's sign-in email. */
async function recipients(site: AlertSite): Promise<string[]> {
  if (site.alertEmail) return [site.alertEmail];
  const owners = await prisma.user.findMany({ where: { businessId: site.businessId, role: "OWNER" }, select: { email: true } });
  return owners.map((o) => o.email);
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " ").trim();
const isPlainEmail = (s: string | null | undefined): s is string => !!s && /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(s);

interface EnquiryForMail {
  name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  message: string | null;
  answers: unknown;
  createdAt: Date;
}

export function buildAlert(site: Pick<AlertSite, "name" | "subdomain">, e: EnquiryForMail, to: string[]): Mail {
  const who = oneLine(e.name || e.email || e.phone || "a visitor").slice(0, 80);
  const answers = Array.isArray(e.answers) ? (e.answers as { label?: unknown; value?: unknown }[]) : [];
  const rows: [string, string][] = [
    ["Name", e.name ?? ""],
    ["Email", e.email ?? ""],
    ["Phone", e.phone ?? ""],
    ["Company", e.company ?? ""],
    ...answers.map((a) => [String(a.label ?? ""), String(a.value ?? "")] as [string, string]),
    ["Message", e.message ?? ""],
  ].filter(([, v]) => v.trim() !== "") as [string, string][];

  const inbox = `${env.WEB_ORIGIN}/enquiries`;
  const when = e.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
  const siteName = oneLine(site.name);

  const text = [
    `New enquiry on ${siteName} (${site.subdomain}.siteryze.com), ${when}.`,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    isPlainEmail(e.email) ? "Reply to this email to answer them directly." : "",
    `See all enquiries: ${inbox}`,
    "",
    "You get these because enquiry alerts are on for this site. Turn them off in Site settings.",
  ].join("\n");

  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f7;font-family:Arial,Helvetica,sans-serif;color:#1e1b2e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:28px">
<tr><td>
<p style="margin:0 0 4px;font-size:13px;color:#6b6880">${escapeHtml(siteName)} &middot; ${escapeHtml(when)}</p>
<h1 style="margin:0 0 20px;font-size:22px">New enquiry from ${escapeHtml(who)}</h1>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:15px;line-height:1.5">
${rows
  .map(
    ([k, v]) =>
      `<tr><td style="padding:8px 12px 8px 0;vertical-align:top;color:#6b6880;white-space:nowrap">${escapeHtml(k)}</td><td style="padding:8px 0;white-space:pre-wrap">${escapeHtml(v)}</td></tr>`,
  )
  .join("\n")}
</table>
<p style="margin:24px 0 0"><a href="${escapeHtml(inbox)}" style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:10px">Open enquiries</a></p>
${isPlainEmail(e.email) ? `<p style="margin:16px 0 0;font-size:13px;color:#6b6880">Press Reply to answer ${escapeHtml(who)} directly.</p>` : ""}
<p style="margin:24px 0 0;font-size:12px;color:#9a97ab">You get these because enquiry alerts are on for ${escapeHtml(site.subdomain)}.siteryze.com. Turn them off in Site settings.</p>
</td></tr></table></td></tr></table></body></html>`;

  return {
    to,
    subject: `New enquiry from ${who} · ${siteName}`.slice(0, 150),
    text,
    html,
    replyTo: isPlainEmail(e.email) ? e.email : undefined,
  };
}

/**
 * Emails the owner about a saved enquiry. Called without await by the public
 * form, so the visitor never waits on the mail server; it never throws.
 */
export async function sendEnquiryAlert(enquiryId: string): Promise<void> {
  try {
    const e = await prisma.enquiry.findUnique({
      where: { id: enquiryId },
      select: {
        name: true,
        email: true,
        phone: true,
        company: true,
        message: true,
        answers: true,
        createdAt: true,
        site: { select: { id: true, businessId: true, name: true, subdomain: true, alertsEnabled: true, alertEmail: true } },
      },
    });
    if (!e || !e.site.alertsEnabled) return;
    const to = await recipients(e.site);
    if (to.length === 0) return;
    await getMailer().send(buildAlert(e.site, e, to));
  } catch (err) {
    console.error(`Enquiry alert email failed for enquiry ${enquiryId}`, err);
  }
}

const testLimiter = createRateLimiter({ limit: 3, windowMs: 10 * 60 * 1000 });

/** Sends a sample alert so the owner can check it arrives (and isn't in spam). */
export async function sendTestAlert(businessId: string, siteId: string) {
  const site = await prisma.site.findFirst({
    where: { id: siteId, businessId },
    select: { id: true, businessId: true, name: true, subdomain: true, alertsEnabled: true, alertEmail: true },
  });
  if (!site) throw notFound("Site");
  if (!testLimiter.allow(site.id)) throw new AppError(429, "TOO_MANY_TESTS", "You've sent a few test emails already. Try again in 10 minutes.");

  const to = await recipients(site);
  if (to.length === 0) throw badRequest("Add an email address for alerts first", "NO_RECIPIENT");
  const sample: EnquiryForMail = {
    name: "Test enquiry",
    email: null,
    phone: null,
    company: null,
    message: "This is a test from SiteRyze. Real enquiries from your website will look like this.",
    answers: null,
    createdAt: new Date(),
  };
  try {
    await getMailer().send(buildAlert(site, sample, to));
  } catch (err) {
    console.error("Test alert email failed", err);
    throw new AppError(502, "MAIL_FAILED", "The email could not be sent. Check the email settings on the server.");
  }
  // With MAIL_DRIVER=console nothing leaves the server, so say so instead of "sent".
  return { sentTo: to, delivered: env.MAIL_DRIVER === "smtp" };
}
