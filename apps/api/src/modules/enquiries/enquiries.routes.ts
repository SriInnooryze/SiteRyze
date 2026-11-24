import { Router } from "express";
import { asyncHandler } from "../../lib/asyncHandler";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import * as controller from "./enquiries.controller";
import { enquiryIdParams, listEnquiriesQuery, markReadSchema } from "./enquiries.validation";

export const enquiryRoutes = Router();
enquiryRoutes.use(requireAuth);

enquiryRoutes.get("/", validate({ query: listEnquiriesQuery }), asyncHandler(controller.list));
enquiryRoutes.patch("/:id", validate({ params: enquiryIdParams, body: markReadSchema }), asyncHandler(controller.markRead));
enquiryRoutes.delete("/:id", validate({ params: enquiryIdParams }), asyncHandler(controller.remove));
