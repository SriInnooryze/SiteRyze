import type { Request, Response } from "express";
import { authOf } from "../../middleware/auth";
import * as business from "./business.service";

export async function get(req: Request, res: Response) {
  res.json(await business.getBusiness(authOf(req).businessId));
}

export async function setLogo(req: Request, res: Response) {
  res.json(await business.setLogo(authOf(req).businessId, req.body.mediaId));
}

export async function setLogoStyle(req: Request, res: Response) {
  res.json(await business.setLogoStyle(authOf(req).businessId, req.body));
}

export async function clearLogo(req: Request, res: Response) {
  res.json(await business.clearLogo(authOf(req).businessId));
}

export async function importLogo(req: Request, res: Response) {
  res.json(await business.importLogoFromCrm(authOf(req).businessId));
}
