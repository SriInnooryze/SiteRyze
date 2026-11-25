import { loadPublishedSite } from "@/lib/publicSite";

/**
 * Browser-tab icon for sites without a logo: the first letter of the site name
 * on the site's main colour. Sites with a logo use the logo instead.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ subdomain: string }> }) {
  const { subdomain } = await params;
  const site = await loadPublishedSite(subdomain);
  if (!site) return new Response("Not found", { status: 404 });

  // Only a safe hex colour and a single letter/digit ever reach the SVG.
  const colour = /^#[0-9a-fA-F]{6}$/.test(site.theme.primary ?? "") ? site.theme.primary : "#111827";
  const letter = (site.name.match(/[\p{L}\p{N}]/u)?.[0] ?? "S").toUpperCase().replace(/[<>&"']/g, "");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${colour}"/><text x="32" y="44" font-family="system-ui, sans-serif" font-size="36" font-weight="700" text-anchor="middle" fill="#ffffff">${letter}</text></svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" } });
}
