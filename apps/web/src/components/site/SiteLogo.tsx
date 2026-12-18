import { DEFAULT_LOGO_STYLE, type LogoShape, type LogoSize, type LogoStyle } from "@siteryze/shared";
import type { CSSProperties } from "react";
import { mediaUrl } from "@/lib/media";

/** Logo height in the site header, in pixels. */
export const LOGO_HEIGHT: Record<LogoSize, number> = { sm: 32, md: 40, lg: 56 };

const RADIUS: Record<LogoShape, string> = {
  original: "",
  rectangle: "rounded-md",
  rounded: "rounded-[24%]",
  square: "",
  circle: "rounded-full",
};

/**
 * The business logo as drawn in site headers, in the owner's chosen shape and size.
 * Used by live sites, the editor preview and the Edit logo popup, so all three match.
 */
export function SiteLogo({ mediaId, style = DEFAULT_LOGO_STYLE, alt }: { mediaId: string; style?: LogoStyle; alt: string }) {
  const h = LOGO_HEIGHT[style.size];
  const shaped = style.shape !== "original";
  const width = style.shape === "rectangle" ? Math.round(h * 1.6) : h;
  const box: CSSProperties = shaped ? { height: h, width } : { height: h, maxWidth: h * 3.5 };
  // "fit" keeps the whole logo visible, on white with a little breathing room.
  const fit = shaped && style.fit === "fit";

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={mediaUrl(mediaId)}
      alt={alt}
      style={box}
      className={[
        "shrink-0",
        shaped ? (fit ? "bg-white object-contain p-[8%] ring-1 ring-black/10" : "object-cover") : "w-auto object-contain",
        RADIUS[style.shape],
      ].join(" ")}
    />
  );
}
