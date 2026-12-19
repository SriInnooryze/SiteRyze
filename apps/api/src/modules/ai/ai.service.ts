import {
  applyDraft,
  buildDraftRequest,
  checkRewrite,
  LAYOUTS,
  normalizeContent,
  readStoredFacts,
  rewriteFields,
  siteContentSchema,
  type LayoutDefinition,
} from "@siteryze/shared";
import { env } from "../../config/env";
import { AiOfflineError, AiServiceError, getAiClient } from "../../integrations/aiService";
import { AppError, badRequest, notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import type { AuthContext } from "../../types/auth";
import { saveFacts } from "../business/business.service";
import type { DraftInput, RewriteInput } from "./ai.validation";

const DAY_MS = 24 * 60 * 60 * 1000;
const DRAFT_ACTION = "site.draft";
const REWRITE_ACTION = "section.rewrite";

/** Drafts left today and tokens left this month for one business. */
async function usage(businessId: string) {
  const now = Date.now();
  const since = { gte: new Date(now - DAY_MS) };
  const [today, rewrites, month] = await Promise.all([
    prisma.aiUsage.count({ where: { businessId, action: DRAFT_ACTION, createdAt: since } }),
    prisma.aiUsage.count({ where: { businessId, action: REWRITE_ACTION, createdAt: since } }),
    prisma.aiUsage.aggregate({ where: { businessId, createdAt: { gte: new Date(now - 30 * DAY_MS) } }, _sum: { tokens: true } }),
  ]);
  const tokens = month._sum.tokens ?? 0;
  return {
    draftsLeftToday: Math.max(0, env.AI_DRAFTS_PER_DAY - today),
    rewritesLeftToday: Math.max(0, env.AI_REWRITES_PER_DAY - rewrites),
    tokensLeftThisMonth: Math.max(0, env.AI_MONTHLY_TOKEN_LIMIT - tokens),
  };
}

/**
 * `available`: AI drafts are set up on this server (the button shows).
 * `online`: the AI service answers right now (the dialog can write a draft).
 */
export async function status(businessId: string) {
  const client = getAiClient();
  const [online, left] = await Promise.all([client ? client.isOnline() : Promise.resolve(false), usage(businessId)]);
  return { available: Boolean(client), online, ...left };
}

/** One draft at a time per business, so two clicks cannot both slip under the limit. */
const inFlight = new Set<string>();

/**
 * Writes a first draft for a site and returns it WITHOUT saving. The editor loads
 * it as one undoable change and saves it like any edit, so the owner reviews it
 * first and nothing reaches the live site until they press Publish.
 */
export async function draftSite(auth: AuthContext, siteId: string, input: DraftInput) {
  const site = await prisma.site.findFirst({ where: { id: siteId, businessId: auth.businessId } });
  if (!site) throw notFound("Site");

  const client = getAiClient();
  if (!client) throw new AppError(501, "AI_NOT_CONFIGURED", "AI drafts are not switched on yet");

  // Remember the answers so the form is pre-filled next time, even if the limit is reached.
  await saveFacts(auth.businessId, input.facts);

  const left = await usage(auth.businessId);
  if (left.draftsLeftToday <= 0) {
    throw new AppError(429, "AI_DAILY_LIMIT", `You can write ${env.AI_DRAFTS_PER_DAY} AI drafts a day. Try again tomorrow, or edit the text yourself.`);
  }
  if (left.tokensLeftThisMonth <= 0) throw new AppError(429, "AI_MONTHLY_LIMIT", "This month's AI allowance is used up. You can still edit everything yourself.");
  if (inFlight.has(auth.businessId)) throw new AppError(409, "AI_BUSY", "A draft is already being written. Wait a moment and try again.");

  inFlight.add(auth.businessId);
  try {
    return await writeDraft(auth, site, input, client);
  } finally {
    inFlight.delete(auth.businessId);
  }
}

/** Turns a failed call to the AI service into a message the owner can act on. */
function aiFailure(err: unknown): never {
  if (err instanceof AiOfflineError) {
    console.error(`${err.message}. Is it running? See "AI first draft" in the README.`);
    throw new AppError(503, "AI_OFFLINE", "The AI writer is offline right now. Try again in a few minutes.");
  }
  if (err instanceof AiServiceError) {
    console.error(err.message);
    throw new AppError(502, "AI_UNAVAILABLE", err.reason);
  }
  console.error("AI request failed", err);
  throw new AppError(502, "AI_UNAVAILABLE", "The AI writer is not responding. Try again in a minute.");
}

/**
 * Edit by chat: rewrites the wording of one section as the owner asked, and returns
 * the changes WITHOUT saving. The editor shows them before and after; the owner
 * applies them (one undoable step) or not. Facts in the section are never sent.
 */
export async function rewriteSection(auth: AuthContext, siteId: string, input: RewriteInput) {
  const site = await prisma.site.findFirst({ where: { id: siteId, businessId: auth.businessId }, select: { id: true } });
  if (!site) throw notFound("Site");

  const client = getAiClient();
  if (!client) throw new AppError(501, "AI_NOT_CONFIGURED", "AI editing is not switched on yet");

  const fields = rewriteFields(input.section);
  if (fields.length === 0) {
    throw new AppError(400, "AI_NOTHING_TO_REWRITE", "This section holds facts only you can give (like hours or contact details), so the AI can't change it. Edit it directly.");
  }

  const left = await usage(auth.businessId);
  if (left.rewritesLeftToday <= 0) {
    throw new AppError(429, "AI_DAILY_LIMIT", `You can ask for ${env.AI_REWRITES_PER_DAY} AI edits a day. Try again tomorrow, or edit the text yourself.`);
  }
  if (left.tokensLeftThisMonth <= 0) throw new AppError(429, "AI_MONTHLY_LIMIT", "This month's AI allowance is used up. You can still edit everything yourself.");
  const lock = `rewrite:${auth.businessId}`;
  if (inFlight.has(lock)) throw new AppError(409, "AI_BUSY", "The AI is still working on your last request. Wait a moment and try again.");

  const business = await prisma.business.findUniqueOrThrow({
    where: { id: auth.businessId },
    select: { name: true, type: true, industry: true, details: true },
  });
  const facts = readStoredFacts(business.details);

  inFlight.add(lock);
  let reply;
  try {
    reply = await client.rewrite({
      business: { name: business.name, type: business.type, industry: business.industry },
      facts,
      instruction: input.instruction,
      page: input.page,
      sectionType: input.section.type,
      fields: fields.map(({ key, label, maxLength, current }) => ({ key, label, maxLength, current })),
    });
  } catch (err) {
    aiFailure(err);
  } finally {
    inFlight.delete(lock);
  }

  await prisma.aiUsage.create({
    data: { businessId: auth.businessId, action: REWRITE_ACTION, tokens: reply.usage.inputTokens + reply.usage.outputTokens },
  });

  const { changes, skipped } = checkRewrite(input.section, business.name, facts, input.instruction, reply);
  return { changes, skipped, note: reply.note, practice: reply.practice, ...(await usage(auth.businessId)) };
}

async function writeDraft(
  auth: AuthContext,
  site: { draftVersionId: string | null; layoutKey: string },
  input: DraftInput,
  client: NonNullable<ReturnType<typeof getAiClient>>,
) {
  let content = input.content;
  if (!content) {
    if (!site.draftVersionId) throw badRequest("This site has no draft yet");
    const draft = await prisma.siteVersion.findFirstOrThrow({ where: { id: site.draftVersionId, businessId: auth.businessId }, select: { content: true } });
    content = siteContentSchema.parse(normalizeContent(draft.content));
  }

  const layout = await prisma.layout.findUnique({ where: { key: site.layoutKey }, select: { definition: true } });
  const offer =
    (layout?.definition as unknown as LayoutDefinition | undefined)?.offerSections ?? LAYOUTS.find((l) => l.key === site.layoutKey)?.offerSections;

  const business = await prisma.business.findUniqueOrThrow({ where: { id: auth.businessId }, select: { name: true, type: true, industry: true } });
  const request = buildDraftRequest(business, content, input.facts, offer);

  let reply;
  try {
    reply = await client.draft(request);
  } catch (err) {
    if (err instanceof AiOfflineError) {
      console.error(`${err.message}. Is it running? See "AI first draft" in the README.`);
      throw new AppError(503, "AI_OFFLINE", "The AI writer is offline right now. Your answers are saved; try again in a few minutes.");
    }
    if (err instanceof AiServiceError) {
      console.error(err.message);
      throw new AppError(502, "AI_UNAVAILABLE", err.reason);
    }
    console.error("AI draft failed", err);
    throw new AppError(502, "AI_UNAVAILABLE", "The AI writer is not responding. Try again in a minute.");
  }

  await prisma.aiUsage.create({
    data: { businessId: auth.businessId, action: DRAFT_ACTION, tokens: reply.usage.inputTokens + reply.usage.outputTokens },
  });

  const result = applyDraft(content, request, reply, offer);
  // Belt and braces: whatever happened above, the editor only ever gets valid content.
  const checked = siteContentSchema.safeParse(result.content);
  if (!checked.success) {
    console.error("AI draft produced invalid content", checked.error.issues.slice(0, 3));
    throw new AppError(502, "AI_INVALID", "The AI draft could not be used. Nothing was changed.");
  }

  return {
    content: checked.data,
    filled: result.filled.length,
    skipped: result.skipped,
    practice: reply.practice,
    ...(await usage(auth.businessId)),
  };
}
