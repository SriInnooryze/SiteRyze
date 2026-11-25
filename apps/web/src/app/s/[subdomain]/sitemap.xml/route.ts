import { absolutePageUrl, loadPublishedSite } from "@/lib/publicSite";

/** sitemap.xml: every page of the published site, so Google finds them all. */

const escapeXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET(_request: Request, { params }: { params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  const site = await loadPublishedSite(subdomain);
  if (!site) return new Response("Not found", { status: 404 });

  const lastmod = new Date(site.publishedAt).toISOString().slice(0, 10);
  const urls = site.content.pages
    .map((p) => `  <url>\n    <loc>${escapeXml(absolutePageUrl(subdomain, p.slug))}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>${p.slug === "/" ? "1.0" : "0.7"}</priority>\n  </url>`)
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
