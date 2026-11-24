import { Router, type Request, type Response } from "express";
import { asyncHandler } from "../../lib/asyncHandler";
import { validate } from "../../middleware/validate";
import { getPublishedSite, submitEnquiry } from "./public.service";
import { enquirySchema, subdomainParams } from "./public.validation";

/** No auth: used by the public website and its enquiry form. */
export const publicRoutes = Router();

publicRoutes.get(
  "/sites/:subdomain",
  validate({ params: subdomainParams }),
  asyncHandler(async (req: Request, res: Response) => {
    res.json(await getPublishedSite(req.params.subdomain));
  }),
);

publicRoutes.post(
  "/sites/:subdomain/enquiries",
  validate({ params: subdomainParams, body: enquirySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    res.status(201).json(await submitEnquiry(req.params.subdomain, req.body, req.ip ?? "unknown"));
  }),
);
