import { Router } from "express";
import { asyncHandler } from "../../lib/asyncHandler";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import * as controller from "./auth.controller";
import { loginSchema, registerSchema } from "./auth.validation";

export const authRoutes = Router();

authRoutes.post("/register", validate({ body: registerSchema }), asyncHandler(controller.register));
authRoutes.post("/login", validate({ body: loginSchema }), asyncHandler(controller.login));
authRoutes.post("/refresh", asyncHandler(controller.refresh));
authRoutes.post("/logout", asyncHandler(controller.logout));
authRoutes.get("/me", requireAuth, asyncHandler(controller.me));
