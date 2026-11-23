import type { Request, Response } from "express";
import { authOf } from "../../middleware/auth";
import * as media from "./media.service";
import { uploadMetaSchema } from "./media.validation";

export async function upload(req: Request, res: Response) {
  const meta = uploadMetaSchema.parse(req.body ?? {});
  res.status(201).json(await media.upload(authOf(req).businessId, req.file, meta.licence));
}

export async function list(req: Request, res: Response) {
  res.json(await media.list(authOf(req).businessId));
}

export async function remove(req: Request, res: Response) {
  await media.remove(authOf(req).businessId, req.params.id);
  res.status(204).end();
}

export async function file(req: Request, res: Response) {
  const { data, mimeType } = await media.readFile(req.params.id);
  res.setHeader("Content-Type", mimeType);
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.send(data);
}
