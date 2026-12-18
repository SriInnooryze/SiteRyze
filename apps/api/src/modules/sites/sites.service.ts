import { buildInitialContent, directionFor, normalizeContent, readLogoStyle, siteContentSchema, type LayoutDefinition } from "@siteryze/shared";
import { AppError, badRequest, notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import type { AuthContext } from "../../types/auth";
import { subdomainSchema, type CreateSiteInput, type DuplicateSiteInput, type PublishInput, type SaveDraftInput, type UpdateSiteInput } from "./sites.validation";

const siteSummary = {
  id: true,
  name: true,
  subdomain: true,
  layoutKey: true,
  theme: true,
  draftVersionId: true,
  publishedVersionId: true,
  alertsEnabled: true,
  alertEmail: true,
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
  if (input.directionKey && !definition.directions?.some((d) => d.key === input.directionKey)) {
    throw badRequest("Unknown style for this layout", "UNKNOWN_DIRECTION");
  }
  const theme = directionFor(definition, input.directionKey)?.theme ?? definition.theme;

  const business = await prisma.business.findUniqueOrThrow({ where: { id: auth.businessId }, select: { name: true } });
  const content = siteContentSchema.parse(buildInitialContent(definition, business.name));

  await assertSubdomainFree(input.subdomain);

  return prisma.$transaction(async (tx) => {
    const site = await tx.site.create({
      data: {
        businessId: auth.businessId,
        name: input.name,
        subdomain: input.subdomain,
        layoutKey: layout.key,
        theme,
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
    ? await prisma.siteVersion.findFirst({ where: { id: site.draftVersionId, businessId }, select: { id: true, content: true, createdAt: true, updatedAt: true } })
    : null;
  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { logoMediaId: true, logoStyle: true } });
  // Older drafts may use previous content shapes; the editor always gets the current one.
  return {
    site,
    // savedAt goes back with "Publish", proving the owner approved this exact text.
    draft: draft && { id: draft.id, createdAt: draft.createdAt, savedAt: draft.updatedAt, content: normalizeContent(draft.content) },
    logoMediaId: business.logoMediaId,
    logoStyle: readLogoStyle(business.logoStyle),
  };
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
  const versions = await prisma.siteVersion.findMany({
    where: { siteId, businessId },
    select: { id: true, status: true, createdAt: true, createdById: true, approvedAt: true, approvedById: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  // Names of the people who approved, from this business only.
  const ids = [...new Set(versions.map((v) => v.approvedById).filter((x): x is string => Boolean(x)))];
  const people = ids.length ? await prisma.user.findMany({ where: { id: { in: ids }, businessId }, select: { id: true, name: true } }) : [];
  const nameOf = new Map(people.map((p) => [p.id, p.name]));
  return versions.map(({ approvedById, ...v }) => ({ ...v, approvedBy: approvedById ? (nameOf.get(approvedById) ?? null) : null }));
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

const DRAFT_CHANGED = () =>
  new AppError(409, "DRAFT_CHANGED", "Your draft changed after you reviewed it (maybe in another tab). Review it again, then publish.");

/**
 * Publishing only moves a pointer. Nothing is copied, so a draft can never leak.
 * It goes live only if it is still exactly the draft the owner reviewed and approved;
 * who approved it, and when, is kept on the version.
 */
export async function publish(auth: AuthContext, siteId: string, input: PublishInput) {
  const site = await findOwnSite(auth.businessId, siteId);
  if (!site.draftVersionId) throw badRequest("Nothing to publish");
  if (site.draftVersionId !== input.versionId) throw DRAFT_CHANGED();
  const savedAt = new Date(input.savedAt);
  return prisma.$transaction(async (tx) => {
    // Conditional on savedAt: an autosave landing between review and publish makes this match nothing.
    const approved = await tx.siteVersion.updateMany({
      where: { id: input.versionId, siteId, businessId: auth.businessId, updatedAt: savedAt },
      data: { status: "PUBLISHED", approvedById: auth.userId, approvedAt: new Date() },
    });
    if (approved.count !== 1) throw DRAFT_CHANGED();
    // Also conditional, so a newer draft saved meanwhile is never skipped over.
    const moved = await tx.site.updateMany({ where: { id: siteId, draftVersionId: input.versionId }, data: { publishedVersionId: input.versionId } });
    if (moved.count !== 1) throw DRAFT_CHANGED();
    return tx.site.findUniqueOrThrow({ where: { id: siteId }, select: siteSummary });
  });
}

/* ---------- Site settings ---------- */

/** Checked up front for a clear message; the unique index still guards against races. */
async function assertSubdomainFree(subdomain: string, exceptSiteId?: string) {
  const taken = await prisma.site.findUnique({ where: { subdomain }, select: { id: true } });
  if (taken && taken.id !== exceptSiteId) {
    throw new AppError(409, "SUBDOMAIN_TAKEN", `${subdomain}.siteryze.com is already taken. Try another web address.`);
  }
}

/** Live "is this address free?" check for forms. Never reveals who owns a taken address. */
export async function checkAddress(businessId: string, subdomain: string, siteId?: string) {
  const parsed = subdomainSchema.safeParse(subdomain);
  if (!parsed.success) return { available: false, message: parsed.error.issues[0]?.message ?? "Invalid address" };
  if (siteId) await findOwnSite(businessId, siteId);
  const taken = await prisma.site.findUnique({ where: { subdomain: parsed.data }, select: { id: true } });
  if (taken && taken.id !== siteId) return { available: false, message: "Already taken. Try another." };
  return { available: true, message: "Available" };
}

/** Rename and/or move to a new web address. The old address stops working at once. */
export async function updateSite(auth: AuthContext, siteId: string, input: UpdateSiteInput) {
  const site = await findOwnSite(auth.businessId, siteId);
  if (input.subdomain && input.subdomain !== site.subdomain) await assertSubdomainFree(input.subdomain, siteId);
  return prisma.site.update({
    where: { id: siteId },
    data: {
      ...(input.name ? { name: input.name } : {}),
      ...(input.subdomain ? { subdomain: input.subdomain } : {}),
      ...(input.alertsEnabled !== undefined ? { alertsEnabled: input.alertsEnabled } : {}),
      ...(input.alertEmail !== undefined ? { alertEmail: input.alertEmail || null } : {}),
    },
    select: siteSummary,
  });
}

/** Takes the site offline. Drafts, versions and enquiries are kept; publish again any time. */
export async function unpublish(auth: AuthContext, siteId: string) {
  const site = await findOwnSite(auth.businessId, siteId);
  if (!site.publishedVersionId) throw badRequest("This site is not published", "NOT_PUBLISHED");
  return prisma.site.update({ where: { id: siteId }, data: { publishedVersionId: null }, select: siteSummary });
}

/** A new draft-only site with the same pages and style. Enquiries and history are not copied. */
export async function duplicateSite(auth: AuthContext, siteId: string, input: DuplicateSiteInput) {
  const source = await findOwnSite(auth.businessId, siteId);
  if (!source.draftVersionId) throw badRequest("This site has nothing to copy yet");
  const draft = await prisma.siteVersion.findFirstOrThrow({ where: { id: source.draftVersionId, businessId: auth.businessId }, select: { content: true } });
  const content = siteContentSchema.parse(normalizeContent(draft.content));
  await assertSubdomainFree(input.subdomain);

  return prisma.$transaction(async (tx) => {
    const site = await tx.site.create({
      data: {
        businessId: auth.businessId,
        name: input.name,
        subdomain: input.subdomain,
        layoutKey: source.layoutKey,
        theme: source.theme as object,
      },
    });
    const version = await tx.siteVersion.create({ data: { siteId: site.id, businessId: auth.businessId, content, createdById: auth.userId } });
    return tx.site.update({ where: { id: site.id }, data: { draftVersionId: version.id }, select: siteSummary });
  });
}

/** Permanently removes the site, its versions and its enquiries. Uploaded images are kept. */
export async function deleteSite(auth: AuthContext, siteId: string, confirmSubdomain: string) {
  const site = await findOwnSite(auth.businessId, siteId);
  if (confirmSubdomain !== site.subdomain) throw badRequest("Type the site's web address exactly to confirm", "CONFIRMATION_MISMATCH");
  await prisma.site.delete({ where: { id: siteId } });
}
