import { Router } from "express";
import multer from "multer";
import { env } from "../../config/env";
import { asyncHandler } from "../../lib/asyncHandler";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import * as controller from "./media.controller";
import { mediaIdParams } from "./media.validation";

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
});

export const mediaRoutes = Router();

// Public: published sites load images from here.
mediaRoutes.get("/:id/file", validate({ params: mediaIdParams }), asyncHandler(controller.file));

mediaRoutes.use(requireAuth);
mediaRoutes.get("/", asyncHandler(controller.list));
mediaRoutes.post("/", uploader.single("file"), asyncHandler(controller.upload));
mediaRoutes.delete("/:id", validate({ params: mediaIdParams }), asyncHandler(controller.remove));
