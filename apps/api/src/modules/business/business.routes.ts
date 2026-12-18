import { Router } from "express";
import { asyncHandler } from "../../lib/asyncHandler";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import * as controller from "./business.controller";
import { setLogoSchema, setLogoStyleSchema } from "./business.validation";

/** The signed-in user's own business. There is no :id: it always comes from the token. */
export const businessRoutes = Router();
businessRoutes.use(requireAuth);

businessRoutes.get("/", asyncHandler(controller.get));
businessRoutes.put("/logo", validate({ body: setLogoSchema }), asyncHandler(controller.setLogo));
businessRoutes.put("/logo/style", validate({ body: setLogoStyleSchema }), asyncHandler(controller.setLogoStyle));
businessRoutes.delete("/logo", asyncHandler(controller.clearLogo));
businessRoutes.post("/logo/import-crm", asyncHandler(controller.importLogo));
