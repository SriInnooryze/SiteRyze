import { Router } from "express";
import { asyncHandler } from "../../lib/asyncHandler";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import * as controller from "./sites.controller";
import { createSiteSchema, saveDraftSchema, siteIdParams, versionParams } from "./sites.validation";

export const siteRoutes = Router();
siteRoutes.use(requireAuth);

siteRoutes.get("/", asyncHandler(controller.list));
siteRoutes.post("/", validate({ body: createSiteSchema }), asyncHandler(controller.create));
siteRoutes.get("/:id", validate({ params: siteIdParams }), asyncHandler(controller.get));
siteRoutes.put("/:id/draft", validate({ params: siteIdParams, body: saveDraftSchema }), asyncHandler(controller.saveDraft));
siteRoutes.get("/:id/versions", validate({ params: siteIdParams }), asyncHandler(controller.versions));
siteRoutes.get("/:id/versions/:versionId", validate({ params: versionParams }), asyncHandler(controller.version));
siteRoutes.post("/:id/publish", validate({ params: siteIdParams }), asyncHandler(controller.publish));
