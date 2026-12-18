import { z } from "zod";

/**
 * How the business logo is drawn in every site header. Stored on the business,
 * like the logo itself, so all of its sites look the same.
 */
export const LOGO_SHAPES = ["original", "rectangle", "rounded", "square", "circle"] as const;
export const LOGO_SIZES = ["sm", "md", "lg"] as const;
/** fill: the image covers the shape (edges may be cropped). fit: the whole image shows inside it. */
export const LOGO_FITS = ["fill", "fit"] as const;

export type LogoShape = (typeof LOGO_SHAPES)[number];
export type LogoSize = (typeof LOGO_SIZES)[number];
export type LogoFit = (typeof LOGO_FITS)[number];

export const logoStyleSchema = z.object({
  shape: z.enum(LOGO_SHAPES),
  size: z.enum(LOGO_SIZES),
  fit: z.enum(LOGO_FITS),
});
export type LogoStyle = z.infer<typeof logoStyleSchema>;

export const DEFAULT_LOGO_STYLE: LogoStyle = { shape: "original", size: "md", fit: "fill" };

/** Reads a stored style, falling back field by field for anything missing or unknown. */
export function readLogoStyle(value: unknown): LogoStyle {
  const v = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const pick = <T extends string>(options: readonly T[], x: unknown, fallback: T): T =>
    typeof x === "string" && (options as readonly string[]).includes(x) ? (x as T) : fallback;
  return {
    shape: pick(LOGO_SHAPES, v.shape, DEFAULT_LOGO_STYLE.shape),
    size: pick(LOGO_SIZES, v.size, DEFAULT_LOGO_STYLE.size),
    fit: pick(LOGO_FITS, v.fit, DEFAULT_LOGO_STYLE.fit),
  };
}
