import { Router } from "express";
import { asyncHandler } from "../../lib/asyncHandler";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import * as controller from "./layouts.controller";
import { listLayoutsQuery } from "./layouts.validation";

export const layoutRoutes = Router();
layoutRoutes.get("/", requireAuth, validate({ query: listLayoutsQuery }), asyncHandler(controller.list));
