import type { MetadataRoute } from "next";

/** robots.txt for the dashboard domain: nothing here is for search engines. Live sites have their own. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
