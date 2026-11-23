import type { Request, Response } from "express";
import { listLayouts } from "./layouts.service";

export async function list(req: Request, res: Response) {
  res.json(await listLayouts(req.query.type as "B2B" | "B2C" | undefined));
}
