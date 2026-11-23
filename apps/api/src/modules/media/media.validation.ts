import { z } from "zod";

export const mediaIdParams = z.object({ id: z.string().min(1).max(40) });

export const uploadMetaSchema = z.object({
  licence: z.string().trim().max(200).optional(),
});

/** SVG is excluded until we add sanitising, because SVG files can carry scripts. */
export const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
