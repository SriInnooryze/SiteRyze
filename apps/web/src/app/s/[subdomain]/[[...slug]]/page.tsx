import { businessStructuredData, pageSeo } from "@siteryze/shared";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { SiteRenderer } from "@/components/site/SiteRenderer";
import { absoluteMediaUrl, absolutePageUrl, loadPublishedSite, type PublishedSite } from "@/lib/publicSite";

/**
 * The live website, rendered on the server so search engines see full HTML.
 * Reached at name.siteryze.com (rewritten here by src/proxy.ts) or /s/name.
 * Only the PUBLISHED version is ever fetched: drafts cannot appear here.
 */

type Params = Promise<{ subdomain: string; slug?: string[] }>;

function findPage(site: PublishedSite, slug?: string[]) {
  const path = "/" + (slug ?? []).join("/");
  return site.content.pages.find((p) => p.slug === path) ?? null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { subdomain, slug } = await params;
  const site = await loadPublishedSite(subdomain);
  const page = site && findPage(site, slug);
  if (!site || !page) return { title: "Page not found", robots: { index: false } };

  const seo = pageSeo(site.name, page, site.logoMediaId);
  const url = absolutePageUrl(subdomain, page.slug);
  const image = seo.imageId ? absoluteMediaUrl(subdomain, seo.imageId) : undefined;

  return {
    title: seo.title,
    description: seo.description || undefined,
    // Live pages are for Google; the dashboard layout says noindex, this overrides it.
    robots: { index: true, follow: true },
    alternates: { canonical: url },
    // What WhatsApp, LinkedIn and Facebook show when the link is shared.
    openGraph: {
      type: "website",
      url,
      siteName: site.name,
      title: seo.title,
      description: seo.description || undefined,
      ...(image ? { images: [{ url: image, alt: seo.title }] } : {}),
    },
    twitter: { card: image ? "summary_large_image" : "summary", title: seo.title, description: seo.description || undefined, ...(image ? { images: [image] } : {}) },
    // Browser-tab icon: the logo, or a letter icon in the site's colour.
    icons: { icon: site.logoMediaId ? absoluteMediaUrl(subdomain, site.logoMediaId) : `/s/${subdomain}/favicon.svg` },
  };
}

export default async function PublicSitePage({ params }: { params: Params }) {
  const { subdomain, slug } = await params;
  const site = await loadPublishedSite(subdomain);
  if (!site) notFound();
  const page = findPage(site, slug);
  if (!page) notFound();

  // On name.siteryze.com links are /about; on the /s/name fallback they keep the prefix.
  const host = (await headers()).get("host") ?? "";
  const onOwnHost = host.startsWith(`${subdomain}.`);
  const linkFor = (s: string) => (onOwnHost ? s : `/s/${subdomain}${s === "/" ? "" : s}`);

  // Business details for Google, built only from facts the owner entered. "<" is
  // escaped so text in the content can never close the script tag.
  const structured = JSON.stringify(
    businessStructuredData({
      siteName: site.name,
      url: absolutePageUrl(subdomain, "/"),
      logoUrl: site.logoMediaId ? absoluteMediaUrl(subdomain, site.logoMediaId) : null,
      content: site.content,
    }),
  ).replace(/</g, "\\u003c");

  return (
    <>
      {page.slug === "/" && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structured }} />}
      <SiteRenderer
        siteName={site.name}
        logoMediaId={site.logoMediaId}
        logoStyle={site.logoStyle}
        theme={site.theme}
        pages={site.content.pages}
        currentSlug={page.slug}
        mode="public"
        linkFor={linkFor}
        subdomain={subdomain}
      />
    </>
  );
}
