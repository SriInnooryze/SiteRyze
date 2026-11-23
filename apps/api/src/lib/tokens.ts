import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import type { AuthContext } from "../types/auth";

export function signAccessToken(ctx: AuthContext): string {
  return jwt.sign({ businessId: ctx.businessId, role: ctx.role }, env.JWT_ACCESS_SECRET, {
    subject: ctx.userId,
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
    algorithm: "HS256",
  });
}

export function verifyAccessToken(token: string): AuthContext {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] });
  if (typeof payload === "string" || !payload.sub || typeof payload.businessId !== "string") {
    throw new Error("Malformed token");
  }
  return { userId: payload.sub, businessId: payload.businessId, role: payload.role };
}

/** Refresh tokens are random strings; only their SHA-256 hash is stored. */
export function newRefreshToken(): { token: string; hash: string } {
  const token = crypto.randomBytes(48).toString("base64url");
  return { token, hash: hashToken(token) };
}

export const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");
