import type { Request, Response } from "express";
import { authOf } from "../../middleware/auth";
import * as enquiries from "./enquiries.service";

export async function list(req: Request, res: Response) {
  const q = req.query as unknown as { siteId?: string; unread?: boolean };
  res.json(await enquiries.listEnquiries(authOf(req).businessId, q));
}

export async function markRead(req: Request, res: Response) {
  res.json(await enquiries.markRead(authOf(req).businessId, req.params.id, req.body.read));
}

export async function remove(req: Request, res: Response) {
  await enquiries.remove(authOf(req).businessId, req.params.id);
  res.status(204).end();
}
