import type { Page as SitePage } from "@siteryze/shared";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { SiteRenderer } from "@/components/site/SiteRenderer";

/**
 * The live website, rendered on the server so search engines see full HTML.
 * Reached at name.siteryze.com (rewritten here by src/proxy.ts) or /s/name.
 * Only the PUBLISHED version is ever fetched: drafts cannot appear here.
 */

interface PublishedSite {
  name: string;
  theme: Record<string, string>;
  logoMediaId: string | null;
  content: { pages: SitePage[] };
}

type Params = Promise<{ subdomain: string; slug?: string[] }>;

const API = process.env.API_URL ?? "http://localhost:4000";

async function loadSite(subdomain: string): Promise<PublishedSite | null> {
  if (!/^[a-z0-9-]{1,32}$/.test(subdomain)) return null;
  // Always fresh, so a page is live the moment the owner publishes it. (A time-based
  // cache served one stale copy after each publish.) Add on-demand revalidation
  // here if traffic ever needs caching.
  const res = await fetch(`${API}/api/public/sites/${subdomain}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Site API returned ${res.status}`);
  return res.json();
}

function findPage(site: PublishedSite, slug?: string[]) {
  const path = "/" + (slug ?? []).join("/");
  return site.content.pages.find((p) => p.slug === path) ?? null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { subdomain, slug } = await params;
  const site = await loadSite(subdomain);
  const page = site && findPage(site, slug);
  if (!site || !page) return { title: "Page not found" };
  return {
    title: page.seo.title || `${page.title} | ${site.name}`,
    description: page.seo.description || undefined,
  };
}

export default async function PublicSitePage({ params }: { params: Params }) {
  const { subdomain, slug } = await params;
  const site = await loadSite(subdomain);
  if (!site) notFound();
  const page = findPage(site, slug);
  if (!page) notFound();

  // On name.siteryze.com links are /about; on the /s/name fallback they keep the prefix.
  const host = (await headers()).get("host") ?? "";
  const onOwnHost = host.startsWith(`${subdomain}.`);
  const linkFor = (s: string) => (onOwnHost ? s : `/s/${subdomain}${s === "/" ? "" : s}`);

  return (
    <SiteRenderer
      siteName={site.name}
      logoMediaId={site.logoMediaId}
      theme={site.theme}
      pages={site.content.pages}
      currentSlug={page.slug}
      mode="public"
      linkFor={linkFor}
      subdomain={subdomain}
    />
  );
}
