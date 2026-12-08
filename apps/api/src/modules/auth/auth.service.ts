import bcrypt from "bcryptjs";
import { env } from "../../config/env";
import { AppError, unauthorized } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { hashToken, newRefreshToken, signAccessToken } from "../../lib/tokens";
import * as passwordReset from "./passwordReset";
import type { LoginInput, RegisterInput } from "./auth.validation";

type UserRow = { id: string; businessId: string; role: "OWNER" | "EDITOR" };

async function issueTokens(user: UserRow) {
  const accessToken = signAccessToken({ userId: user.id, businessId: user.businessId, role: user.role });
  const refresh = newRefreshToken();
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: refresh.hash,
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000),
    },
  });
  return { accessToken, refreshToken: refresh.token };
}

async function sessionFor(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true, business: { select: { id: true, name: true, type: true } } },
  });
  const { business, ...rest } = user;
  return { user: rest, business };
}

/** Sign-up creates the Business (tenant) and its owner in one transaction. */
export async function register(input: RegisterInput) {
  const exists = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (exists) throw new AppError(409, "EMAIL_TAKEN", "An account with this email already exists");

  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
  const business = await prisma.business.create({
    data: {
      name: input.businessName,
      type: input.businessType,
      industry: input.industry,
      users: { create: { email: input.email, name: input.name, passwordHash, role: "OWNER" } },
    },
    select: { users: { select: { id: true, businessId: true, role: true } } },
  });
  const user = business.users[0];
  return { ...(await issueTokens(user)), ...(await sessionFor(user.id)) };
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  // Same message for unknown email and wrong password, so emails cannot be probed.
  const ok = user ? await bcrypt.compare(input.password, user.passwordHash) : false;
  if (!user || !ok) throw unauthorized("Invalid email or password", "INVALID_CREDENTIALS");
  return { ...(await issueTokens(user)), ...(await sessionFor(user.id)) };
}

/** Rotates the refresh token. Reusing an old (revoked) token revokes every session of that user. */
export async function refresh(token: string | undefined) {
  if (!token) throw unauthorized("No session", "NO_REFRESH_TOKEN");
  const row = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, businessId: true, role: true } } },
  });
  if (!row) throw unauthorized("Session expired", "REFRESH_INVALID");
  if (row.revokedAt) {
    await prisma.refreshToken.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    throw unauthorized("Session expired", "REFRESH_REUSED");
  }
  if (row.expiresAt < new Date()) throw unauthorized("Session expired", "REFRESH_EXPIRED");

  await prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
  return { ...(await issueTokens(row.user)), ...(await sessionFor(row.user.id)) };
}

export async function logout(token: string | undefined) {
  if (!token) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export const me = (userId: string) => sessionFor(userId);

/** After a reset every old session is gone, so this signs the owner straight in. */
export async function resetPassword(token: string, password: string) {
  const user = await passwordReset.resetPassword(token, password);
  return { ...(await issueTokens(user)), ...(await sessionFor(user.id)) };
}
