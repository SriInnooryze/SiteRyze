import type { NextFunction, Request, Response } from "express";
import { unauthorized } from "../lib/errors";
import { verifyAccessToken } from "../lib/tokens";
import type { AuthContext } from "../types/auth";

/** Verifies the Bearer access token and puts { userId, businessId, role } on req.auth. */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return next(unauthorized());
  try {
    req.auth = verifyAccessToken(header.slice(7));
    next();
  } catch {
    next(unauthorized("Session expired", "TOKEN_INVALID"));
  }
}

/** The only way controllers get the tenant: from the verified token. */
export function authOf(req: Request): AuthContext {
  if (!req.auth) throw unauthorized();
  return req.auth;
}
