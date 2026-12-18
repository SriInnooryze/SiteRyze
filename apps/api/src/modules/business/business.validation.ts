import { logoStyleSchema } from "@siteryze/shared";
import { z } from "zod";

export const setLogoSchema = z.object({ mediaId: z.string().min(1).max(40) });

/** All three fields are required, so a save always stores a complete style. */
export const setLogoStyleSchema = logoStyleSchema.strict();

export type SetLogoInput = z.infer<typeof setLogoSchema>;
