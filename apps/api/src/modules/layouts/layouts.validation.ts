import { z } from "zod";

export const listLayoutsQuery = z.object({ type: z.enum(["B2B", "B2C"]).optional() });
