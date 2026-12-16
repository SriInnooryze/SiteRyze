import bcrypt from "bcryptjs";
import { env } from "../../config/env";
import { AppError, badRequest } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { createRateLimiter } from "../../lib/rateLimit";
import { hashToken, newRefreshToken } from "../../lib/tokens";
import { getMailer, type Mail } from "../../mail";

/**
 * "Forgot password" by email link.
 *
 * - The answer is the same whether or not the email has an account, and the
 *   email is sent after the response, so neither the message nor the timing
 *   tells a stranger who has signed up.
 * - The link carries a random token; only its SHA-256 hash is stored. It works
 *   once, for 30 minutes, and asking again cancels older links.
 * - Setting a new password signs the account out everywhere (all refresh
 *   tokens are revoked), so whoever had the old password loses access.
 */

export const RESET_TTL_MINUTES = 30;

// Per address: stops someone flooding an inbox. Per IP: stops probing many addresses.
export const resetEmailLimiter = createRateLimiter({ limit: 3, windowMs: 60 * 60 * 1000 });
export const resetIpLimiter = createRateLimiter({ limit: 10, windowMs: 60 * 60 * 1000 });
/** Uses of reset links (check + set password) per IP, so links cannot be guessed at speed. */
export const resetLinkLimiter = createRateLimiter({ limit: 30, windowMs: 15 * 60 * 1000 });

export function checkLinkLimit(ip: string) {
  if (!resetLinkLimiter.allow(ip)) throw new AppError(429, "TOO_MANY_REQUESTS", "Too many tries. Wait 15 minutes and try again.");
}

export function buildResetMail(name: string, email: string, link: string): Mail {
  const text = [
    `Hi ${name},`,
    "",
    "Someone asked to reset the password for your SiteRyze account. If it was you, open this link to choose a new password:",
    "",
    link,
    "",
    `The link works once and expires in ${RESET_TTL_MINUTES} minutes.`,
    "If you didn't ask for this, ignore this email; your password stays the same.",
  ].join("\n");

  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f7;font-family:Arial,Helvetica,sans-serif;color:#1e1b2e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;padding:28px">
<tr><td>
<h1 style="margin:0 0 12px;font-size:22px">Reset your password</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.5">Hi ${esc(name)}, someone asked to reset the password for your SiteRyze account. If it was you, choose a new password below.</p>
<p style="margin:0"><a href="${esc(link)}" style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:10px">Choose a new password</a></p>
<p style="margin:20px 0 0;font-size:13px;color:#6b6880">The link works once and expires in ${RESET_TTL_MINUTES} minutes. If you didn't ask for this, ignore this email; your password stays the same.</p>
</td></tr></table></td></tr></table></body></html>`;

  return { to: [email], subject: "Reset your SiteRyze password", text, html };
}

/** Creates a link and emails it. Never throws: the caller has already answered. */
async function sendResetLink(email: string) {
  try {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
    if (!user) return;
    const { token, hash } = newRefreshToken();
    await prisma.$transaction([
      // Only the newest link works.
      prisma.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
      prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash: hash, expiresAt: new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000) },
      }),
    ]);
    const link = `${env.WEB_ORIGIN}/reset-password#token=${token}`;
    await getMailer().send(buildResetMail(user.name, user.email, link));
  } catch (err) {
    console.error("Password reset email failed", err);
  }
}

export function requestReset(email: string, ip: string) {
  if (!resetIpLimiter.allow(ip)) throw new AppError(429, "TOO_MANY_REQUESTS", "Too many reset requests. Try again in an hour.");
  // Over the per-address limit we still answer "sent", but send nothing.
  if (resetEmailLimiter.allow(email)) void sendResetLink(email);
}

async function usableToken(token: string) {
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) }, select: { id: true, userId: true, usedAt: true, expiresAt: true } });
  if (!row || row.usedAt || row.expiresAt < new Date()) return null;
  return row;
}

const expired = () => badRequest("This reset link has expired or was already used. Ask for a new one.", "RESET_LINK_INVALID");

/** Lets the page say "link expired" before the owner types a new password. */
export async function checkResetToken(token: string, ip: string) {
  checkLinkLimit(ip);
  return { valid: !!(await usableToken(token)) };
}

/** Sets the new password, uses up the link and signs the account out everywhere. Returns the user to sign in. */
export async function resetPassword(token: string, password: string) {
  const row = await usableToken(token);
  if (!row) throw expired();
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    // Claim the link first, guarded on usedAt: if two requests race with one
    // link, the loser throws here and its whole transaction rolls back.
    const claimed = await tx.passwordResetToken.updateMany({ where: { id: row.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
    if (claimed.count === 0) throw expired();
    await tx.passwordResetToken.updateMany({ where: { userId: row.userId, usedAt: null }, data: { usedAt: now } });
    await tx.refreshToken.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: now } });
    return tx.user.update({ where: { id: row.userId }, data: { passwordHash }, select: { id: true, businessId: true, role: true } });
  });
}
