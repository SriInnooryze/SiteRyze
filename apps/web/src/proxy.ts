import { NextResponse, type NextRequest } from "next/server";

/**
 * Serves each business's website on its own subdomain.
 *   precision-pumps.localhost:3000/about  ->  /s/precision-pumps/about
 * The dashboard stays on the root domain (localhost:3000, later app.siteryze.com).
 * Locally, browsers send *.localhost to this machine, so no DNS setup is needed.
 */
const ROOT_DOMAIN = process.env.ROOT_DOMAIN ?? "localhost:3000";
/** Shared with the API. Proves a request came through this website (see apps/api middleware/proxyKey.ts). */
const PROXY_SECRET = process.env.PROXY_SECRET;
const RESERVED = new Set(["www", "app", "api", "admin"]);

export function proxy(request: NextRequest) {
  // /api/* is forwarded to the API by the rewrite in next.config.mjs. Add the website's
  // secret on the way; any key a caller sent is replaced, never passed along.
  if (request.nextUrl.pathname.startsWith("/api/")) {
    const headers = new Headers(request.headers);
    headers.delete("x-siteryze-proxy-key");
    if (PROXY_SECRET) headers.set("x-siteryze-proxy-key", PROXY_SECRET);
    return NextResponse.next({ request: { headers } });
  }

  const host = request.headers.get("host") ?? "";
  if (host === ROOT_DOMAIN || !host.endsWith(`.${ROOT_DOMAIN}`)) return NextResponse.next();

  const subdomain = host.slice(0, -(ROOT_DOMAIN.length + 1)).toLowerCase();
  if (RESERVED.has(subdomain) || subdomain.includes(".")) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = `/s/${subdomain}${url.pathname === "/" ? "" : url.pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Never rewrite API calls, Next.js assets or other files with an extension,
  // except the per-site SEO files, which each live site serves itself.
  // /api/:path* only gets the secret header added.
  matcher: ["/((?!api/|_next/|favicon.ico|.*\\..*).*)", "/sitemap.xml", "/robots.txt", "/favicon.svg", "/api/:path*"],
};
