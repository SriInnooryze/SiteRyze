import { notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";

/** What visitors get. Reads ONLY publishedVersionId, so drafts are never reachable here. */
export async function getPublishedSite(subdomain: string) {
  const site = await prisma.site.findUnique({
    where: { subdomain },
    select: { name: true, theme: true, publishedVersionId: true, business: { select: { logoMediaId: true } } },
  });
  if (!site?.publishedVersionId) throw notFound("Site");
  const version = await prisma.siteVersion.findUnique({
    where: { id: site.publishedVersionId },
    select: { content: true, createdAt: true },
  });
  if (!version) throw notFound("Site");
  return {
    name: site.name,
    theme: site.theme,
    logoMediaId: site.business.logoMediaId,
    content: version.content,
    publishedAt: version.createdAt,
  };
}
