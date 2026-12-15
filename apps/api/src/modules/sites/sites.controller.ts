import type { Request, Response } from "express";
import { authOf } from "../../middleware/auth";
import { sendTestAlert } from "../enquiries/enquiryAlerts";
import * as sites from "./sites.service";

export async function list(req: Request, res: Response) {
  res.json(await sites.listSites(authOf(req).businessId));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await sites.createSite(authOf(req), req.body));
}

export async function get(req: Request, res: Response) {
  res.json(await sites.getSite(authOf(req).businessId, req.params.id));
}

export async function saveDraft(req: Request, res: Response) {
  res.json(await sites.saveDraft(authOf(req), req.params.id, req.body));
}

export async function versions(req: Request, res: Response) {
  res.json(await sites.listVersions(authOf(req).businessId, req.params.id));
}

export async function version(req: Request, res: Response) {
  res.json(await sites.getVersion(authOf(req).businessId, req.params.id, req.params.versionId));
}

export async function publish(req: Request, res: Response) {
  res.json(await sites.publish(authOf(req), req.params.id, req.body));
}

export async function checkAddress(req: Request, res: Response) {
  const q = req.query as { subdomain: string; siteId?: string };
  res.json(await sites.checkAddress(authOf(req).businessId, q.subdomain, q.siteId));
}

export async function update(req: Request, res: Response) {
  res.json(await sites.updateSite(authOf(req), req.params.id, req.body));
}

export async function unpublish(req: Request, res: Response) {
  res.json(await sites.unpublish(authOf(req), req.params.id));
}

export async function duplicate(req: Request, res: Response) {
  res.status(201).json(await sites.duplicateSite(authOf(req), req.params.id, req.body));
}

export async function remove(req: Request, res: Response) {
  await sites.deleteSite(authOf(req), req.params.id, req.body.confirmSubdomain);
  res.status(204).end();
}

export async function testAlert(req: Request, res: Response) {
  res.json(await sendTestAlert(authOf(req).businessId, req.params.id));
}
