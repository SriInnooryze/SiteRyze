import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler";
import { validate } from "../../middleware/validate";
import { getPublishedSite } from "./public.service";

const subdomainParams = z.object({ subdomain: z.string().trim().toLowerCase().min(1).max(32) });

/** No auth: used by the public site renderer. The enquiry POST arrives here in Stage 4. */
export const publicRoutes = Router();
publicRoutes.get(
  "/sites/:subdomain",
  validate({ params: subdomainParams }),
  asyncHandler(async (req: Request, res: Response) => {
    res.json(await getPublishedSite(req.params.subdomain));
  }),
);
