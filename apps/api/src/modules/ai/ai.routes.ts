import { Router } from "express";
import { asyncHandler } from "../../lib/asyncHandler";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import * as controller from "./ai.controller";
import { draftParams, draftSchema, rewriteSchema } from "./ai.validation";

export const aiRoutes = Router();
aiRoutes.use(requireAuth);

aiRoutes.get("/status", asyncHandler(controller.status));
aiRoutes.post("/sites/:id/draft", validate({ params: draftParams, body: draftSchema }), asyncHandler(controller.draft));
aiRoutes.post("/sites/:id/rewrite", validate({ params: draftParams, body: rewriteSchema }), asyncHandler(controller.rewrite));
