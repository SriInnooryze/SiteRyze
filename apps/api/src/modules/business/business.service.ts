import { readLogoStyle, readStoredFacts, type BusinessFacts, type LogoStyle } from "@siteryze/shared";
import { getCrmClient } from "../../integrations/leadryze";
import { AppError, badRequest, notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import * as media from "../media/media.service";

export async function getBusiness(businessId: string) {
  const b = await prisma.business.findUniqueOrThrow({
    where: { id: businessId },
    select: { id: true, name: true, type: true, industry: true, logoMediaId: true, logoStyle: true, crmTenantId: true, details: true },
  });
  const { crmTenantId, details, logoStyle, ...rest } = b;
  return { ...rest, logoStyle: readLogoStyle(logoStyle), facts: readStoredFacts(details), crmLinked: Boolean(crmTenantId), crmAvailable: Boolean(getCrmClient()) };
}

/** The owner's answers from the AI draft form. Kept in Business.details so the form is pre-filled. */
export async function saveFacts(businessId: string, facts: BusinessFacts) {
  const b = await prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { details: true } });
  const details = b.details && typeof b.details === "object" && !Array.isArray(b.details) ? b.details : {};
  await prisma.business.update({ where: { id: businessId }, data: { details: { ...details, facts } } });
}

/** Uses an already-uploaded file as the logo. The file must belong to this business. */
export async function setLogo(businessId: string, mediaId: string) {
  const file = await prisma.media.findFirst({ where: { id: mediaId, businessId }, select: { id: true } });
  if (!file) throw notFound("File");
  await prisma.business.update({ where: { id: businessId }, data: { logoMediaId: file.id } });
  return getBusiness(businessId);
}

/** Shape, size and fit of the logo in every site header. */
export async function setLogoStyle(businessId: string, style: LogoStyle) {
  await prisma.business.update({ where: { id: businessId }, data: { logoStyle: style } });
  return getBusiness(businessId);
}

export async function clearLogo(businessId: string) {
  await prisma.business.update({ where: { id: businessId }, data: { logoMediaId: null } });
  return getBusiness(businessId);
}

/** Copies the logo from the linked LeadRyze tenant into SiteRyze media and uses it. */
export async function importLogoFromCrm(businessId: string) {
  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { crmTenantId: true } });
  if (!business.crmTenantId) throw badRequest("This business is not linked to LeadRyze yet", "CRM_NOT_LINKED");

  const client = getCrmClient();
  if (!client) throw new AppError(501, "CRM_NOT_CONFIGURED", "The LeadRyze connection is not set up yet");

  let logo: Awaited<ReturnType<typeof client.fetchLogo>>;
  try {
    logo = await client.fetchLogo(business.crmTenantId);
  } catch (err) {
    console.error("LeadRyze logo import failed", err);
    throw new AppError(502, "CRM_UNAVAILABLE", "Could not reach LeadRyze. Try again later");
  }
  if (!logo) throw notFound("Logo in LeadRyze");

  // Same checks as a manual upload: real image type, size limit.
  const saved = await media.upload(businessId, { buffer: logo.data, originalname: logo.filename, size: logo.data.length }, "Imported from LeadRyze CRM");
  return setLogo(businessId, saved.id);
}
