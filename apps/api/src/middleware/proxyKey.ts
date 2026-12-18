import { timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, RequestHandler, Response } from "express";

/** Header the website adds to every request it forwards to the API. */
export const PROXY_KEY_HEADER = "x-siteryze-proxy-key";

/** True when the request carries the website's secret. Constant-time, so the key can't be guessed byte by byte. */
export function hasProxyKey(req: Request, secret: string | undefined): boolean {
  if (!secret) return false;
  const sent = req.get(PROXY_KEY_HEADER);
  if (!sent) return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * With a secret set, only the website may call the API: requests sent straight to the
 * API's own address are refused. That also stops callers faking their IP in
 * X-Forwarded-For to get round the rate limits. Without a secret (laptop, tests) it does nothing.
 */
export function requireProxyKey(secret: string | undefined): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!secret || hasProxyKey(req, secret)) return next();
    res.status(403).json({ error: { code: "DIRECT_ACCESS", message: "Use the SiteRyze website to reach this service" } });
  };
}
