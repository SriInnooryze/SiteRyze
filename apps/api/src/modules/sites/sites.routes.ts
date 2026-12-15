import { Router } from "express";
import { asyncHandler } from "../../lib/asyncHandler";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import * as controller from "./sites.controller";
import { addressCheckQuery, createSiteSchema, deleteSiteSchema, duplicateSiteSchema, publishSchema, saveDraftSchema, siteIdParams, updateSiteSchema, versionParams } from "./sites.validation";

export const siteRoutes = Router();
siteRoutes.use(requireAuth);

siteRoutes.get("/", asyncHandler(controller.list));
// Before "/:id" so "address-check" is not read as a site id.
siteRoutes.get("/address-check", validate({ query: addressCheckQuery }), asyncHandler(controller.checkAddress));
siteRoutes.post("/", validate({ body: createSiteSchema }), asyncHandler(controller.create));
siteRoutes.get("/:id", validate({ params: siteIdParams }), asyncHandler(controller.get));
siteRoutes.patch("/:id", validate({ params: siteIdParams, body: updateSiteSchema }), asyncHandler(controller.update));
siteRoutes.delete("/:id", validate({ params: siteIdParams, body: deleteSiteSchema }), asyncHandler(controller.remove));
siteRoutes.put("/:id/draft", validate({ params: siteIdParams, body: saveDraftSchema }), asyncHandler(controller.saveDraft));
siteRoutes.get("/:id/versions", validate({ params: siteIdParams }), asyncHandler(controller.versions));
siteRoutes.get("/:id/versions/:versionId", validate({ params: versionParams }), asyncHandler(controller.version));
siteRoutes.post("/:id/publish", validate({ params: siteIdParams, body: publishSchema }), asyncHandler(controller.publish));
siteRoutes.post("/:id/unpublish", validate({ params: siteIdParams }), asyncHandler(controller.unpublish));
siteRoutes.post("/:id/alerts/test", validate({ params: siteIdParams }), asyncHandler(controller.testAlert));
siteRoutes.post("/:id/duplicate", validate({ params: siteIdParams, body: duplicateSiteSchema }), asyncHandler(controller.duplicate));
