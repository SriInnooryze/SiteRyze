import type { Request, Response } from "express";
import { env, isProd } from "../../config/env";
import { authOf } from "../../middleware/auth";
import * as authService from "./auth.service";
import * as passwordReset from "./passwordReset";

export const REFRESH_COOKIE = "sr_refresh";

function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
  });
}

type Session = Awaited<ReturnType<typeof authService.login>>;

function sendSession(res: Response, { refreshToken, ...session }: Session, status = 200) {
  setRefreshCookie(res, refreshToken);
  res.status(status).json(session);
}

export async function register(req: Request, res: Response) {
  sendSession(res, await authService.register(req.body, req.ip ?? "unknown"), 201);
}

export async function login(req: Request, res: Response) {
  sendSession(res, await authService.login(req.body, req.ip ?? "unknown"));
}

export async function refresh(req: Request, res: Response) {
  sendSession(res, await authService.refresh(req.cookies?.[REFRESH_COOKIE]));
}

export async function logout(req: Request, res: Response) {
  await authService.logout(req.cookies?.[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, { path: "/api/auth" });
  res.status(204).end();
}

export async function forgotPassword(req: Request, res: Response) {
  passwordReset.requestReset(req.body.email, req.ip ?? "unknown");
  res.json({ ok: true });
}

export async function checkResetToken(req: Request, res: Response) {
  res.json(await passwordReset.checkResetToken(req.body.token, req.ip ?? "unknown"));
}

export async function resetPassword(req: Request, res: Response) {
  sendSession(res, await authService.resetPassword(req.body.token, req.body.password, req.ip ?? "unknown"));
}

export async function me(req: Request, res: Response) {
  res.json(await authService.me(authOf(req).userId));
}
