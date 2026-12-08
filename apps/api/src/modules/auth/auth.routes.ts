import { Router } from "express";
import { asyncHandler } from "../../lib/asyncHandler";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import * as controller from "./auth.controller";
import { checkResetSchema, forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from "./auth.validation";

export const authRoutes = Router();

authRoutes.post("/register", validate({ body: registerSchema }), asyncHandler(controller.register));
authRoutes.post("/login", validate({ body: loginSchema }), asyncHandler(controller.login));
authRoutes.post("/refresh", asyncHandler(controller.refresh));
authRoutes.post("/logout", asyncHandler(controller.logout));
authRoutes.post("/forgot-password", validate({ body: forgotPasswordSchema }), asyncHandler(controller.forgotPassword));
// POST, not GET, so the token never lands in access logs as a query string.
authRoutes.post("/reset-password/check", validate({ body: checkResetSchema }), asyncHandler(controller.checkResetToken));
authRoutes.post("/reset-password", validate({ body: resetPasswordSchema }), asyncHandler(controller.resetPassword));
authRoutes.get("/me", requireAuth, asyncHandler(controller.me));
