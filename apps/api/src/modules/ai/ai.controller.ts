import type { Request, Response } from "express";
import { authOf } from "../../middleware/auth";
import * as ai from "./ai.service";

export async function status(req: Request, res: Response) {
  res.json(await ai.status(authOf(req).businessId));
}

export async function rewrite(req: Request, res: Response) {
  res.json(await ai.rewriteSection(authOf(req), req.params.id as string, req.body));
}

export async function draft(req: Request, res: Response) {
  res.json(await ai.draftSite(authOf(req), req.params.id as string, req.body));
}
