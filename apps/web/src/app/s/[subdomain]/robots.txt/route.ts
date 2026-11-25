import { absolutePageUrl, loadPublishedSite } from "@/lib/publicSite";

/** robots.txt for a live site: everything may be indexed, and here is the sitemap. */
export async function GET(_request: Request, { params }: { params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  const site = await loadPublishedSite(subdomain);
  // An unpublished site asks search engines to stay away.
  const body = site
    ? `User-agent: *\nAllow: /\n\nSitemap: ${absolutePageUrl(subdomain, "/")}sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
