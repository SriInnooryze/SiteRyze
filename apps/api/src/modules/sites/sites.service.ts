import { buildInitialContent, normalizeContent, siteContentSchema, type LayoutDefinition } from "@siteryze/shared";
import { AppError, badRequest, notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import type { AuthContext } from "../../types/auth";
import type { CreateSiteInput, SaveDraftInput } from "./sites.validation";

const siteSummary = {
  id: true,
  name: true,
  subdomain: true,
  layoutKey: true,
  theme: true,
  draftVersionId: true,
  publishedVersionId: true,
  updatedAt: true,
} as const;

export function listSites(businessId: string) {
  return prisma.site.findMany({ where: { businessId }, select: siteSummary, orderBy: { createdAt: "desc" } });
}

/** Always filters by businessId: another business's site id simply "does not exist". */
async function findOwnSite(businessId: string, siteId: string) {
  const site = await prisma.site.findFirst({ where: { id: siteId, businessId } });
  if (!site) throw notFound("Site");
  return site;
}

export async function createSite(auth: AuthContext, input: CreateSiteInput) {
  const layout = await prisma.layout.findUnique({ where: { key: input.layoutKey } });
  if (!layout) throw badRequest("Unknown layout", "UNKNOWN_LAYOUT");
  const definition = layout.definition as unknown as LayoutDefinition;

  const business = await prisma.business.findUniqueOrThrow({ where: { id: auth.businessId }, select: { name: true } });
  const content = siteContentSchema.parse(buildInitialContent(definition, business.name));

  // Checked up front for a clear message; the unique index still guards against races.
  const taken = await prisma.site.findUnique({ where: { subdomain: input.subdomain }, select: { id: true } });
  if (taken) throw new AppError(409, "SUBDOMAIN_TAKEN", `${input.subdomain}.siteryze.com is already taken. Try another web address.`);

  return prisma.$transaction(async (tx) => {
    const site = await tx.site.create({
      data: {
        businessId: auth.businessId,
        name: input.name,
        subdomain: input.subdomain,
        layoutKey: layout.key,
        theme: definition.theme,
      },
    });
    const version = await tx.siteVersion.create({
      data: { siteId: site.id, businessId: auth.businessId, content, createdById: auth.userId },
    });
    return tx.site.update({ where: { id: site.id }, data: { draftVersionId: version.id }, select: siteSummary });
  });
}

export async function getSite(businessId: string, siteId: string) {
  const site = await findOwnSite(businessId, siteId);
  const draft = site.draftVersionId
    ? await prisma.siteVersion.findFirst({ where: { id: site.draftVersionId, businessId }, select: { id: true, content: true, createdAt: true } })
    : null;
  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { logoMediaId: true } });
  // Older drafts may use previous content shapes; the editor always gets the current one.
  return { site, draft: draft && { ...draft, content: normalizeContent(draft.content) }, logoMediaId: business.logoMediaId };
}

/** Each save is a new immutable version; the draft pointer moves to it. */
/** Autosaves within this window keep updating one draft version instead of adding new ones. */
const AUTOSAVE_GROUP_MS = 10 * 60 * 1000;

export async function saveDraft(auth: AuthContext, siteId: string, input: SaveDraftInput) {
  const site = await findOwnSite(auth.businessId, siteId);

  // Autosave: reuse the current draft when it is not live, is this user's, and is recent.
  // Published versions are never changed, so the live site and "Restore" stay trustworthy.
  if (input.autosave && site.draftVersionId && site.draftVersionId !== site.publishedVersionId) {
    const current = await prisma.siteVersion.findFirst({
      where: { id: site.draftVersionId, businessId: auth.businessId, status: "DRAFT", createdById: auth.userId },
      select: { id: true, createdAt: true },
    });
    if (current && Date.now() - current.createdAt.getTime() < AUTOSAVE_GROUP_MS) {
      return prisma.$transaction(async (tx) => {
        await tx.siteVersion.update({ where: { id: current.id }, data: { content: input.content } });
        if (input.theme) await tx.site.update({ where: { id: siteId }, data: { theme: input.theme } });
        return { ...current, grouped: true };
      });
    }
  }

  return prisma.$transaction(async (tx) => {
    const version = await tx.siteVersion.create({
      data: { siteId, businessId: auth.businessId, content: input.content, createdById: auth.userId },
      select: { id: true, createdAt: true },
    });
    await tx.site.update({
      where: { id: siteId },
      data: { draftVersionId: version.id, ...(input.theme ? { theme: input.theme } : {}) },
    });
    return version;
  });
}

export async function listVersions(businessId: string, siteId: string) {
  await findOwnSite(businessId, siteId);
  return prisma.siteVersion.findMany({
    where: { siteId, businessId },
    select: { id: true, status: true, createdAt: true, createdById: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

/** One saved version's content, so the editor can restore it as a new draft. */
export async function getVersion(businessId: string, siteId: string, versionId: string) {
  await findOwnSite(businessId, siteId);
  const version = await prisma.siteVersion.findFirst({
    where: { id: versionId, siteId, businessId },
    select: { id: true, status: true, content: true, createdAt: true },
  });
  if (!version) throw notFound("Version");
  return { ...version, content: normalizeContent(version.content) };
}

/** Publishing only moves a pointer. Nothing is copied, so a draft can never leak. */
export async function publish(auth: AuthContext, siteId: string) {
  const site = await findOwnSite(auth.businessId, siteId);
  if (!site.draftVersionId) throw badRequest("Nothing to publish");
  const versionId = site.draftVersionId;
  return prisma.$transaction(async (tx) => {
    await tx.siteVersion.update({ where: { id: versionId }, data: { status: "PUBLISHED" } });
    return tx.site.update({ where: { id: siteId }, data: { publishedVersionId: versionId }, select: siteSummary });
  });
}
