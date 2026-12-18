import type { LogoStyle, Page as SitePage } from "@siteryze/shared";
import { mediaUrl, siteUrl } from "./media";

/** Server-only helpers for the live website (page, sitemap, robots, icon). */

export interface PublishedSite {
  name: string;
  theme: Record<string, string>;
  logoMediaId: string | null;
  logoStyle: LogoStyle;
  content: { pages: SitePage[] };
  publishedAt: string;
}

const API = process.env.API_URL ?? "http://localhost:4000";
/** Server-side calls go straight to the API, so they carry the website's secret themselves. */
const apiHeaders: Record<string, string> = process.env.PROXY_SECRET ? { "x-siteryze-proxy-key": process.env.PROXY_SECRET } : {};

export const isValidSubdomain = (s: string) => /^[a-z0-9-]{1,32}$/.test(s);

/**
 * The PUBLISHED version only. Always fresh, so a page is live the moment the owner
 * publishes it. Add on-demand revalidation here if traffic ever needs caching.
 */
export async function loadPublishedSite(subdomain: string): Promise<PublishedSite | null> {
  if (!isValidSubdomain(subdomain)) return null;
  const res = await fetch(`${API}/api/public/sites/${subdomain}`, { cache: "no-store", headers: apiHeaders });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Site API returned ${res.status}`);
  return res.json();
}

/** Full public address of a page, e.g. https://name.siteryze.com/about */
export const absolutePageUrl = (subdomain: string, slug: string) => `${siteUrl(subdomain).replace(/\/$/, "")}${slug === "/" ? "/" : slug}`;

/** Full address of an uploaded image, for meta tags that need absolute URLs. */
export const absoluteMediaUrl = (subdomain: string, id: string) => `${siteUrl(subdomain).replace(/\/$/, "")}${mediaUrl(id)}`;
