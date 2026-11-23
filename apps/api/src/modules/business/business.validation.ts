import { z } from "zod";

export const setLogoSchema = z.object({ mediaId: z.string().min(1).max(40) });

export type SetLogoInput = z.infer<typeof setLogoSchema>;
