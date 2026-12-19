import { applyDraft, buildDraftRequest, buildInitialContent, industrialSupplier, unsupportedClaims, type BusinessFacts, type DraftRequest } from "@siteryze/shared";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { AiOfflineError, AiServiceError, setAiClient, type AiClient } from "../src/integrations/aiService";
import { prisma } from "../src/lib/prisma";

const app = createApp();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

const facts: BusinessFacts = {
  summary: "We make hydraulic seals and gaskets for 40 tonne presses",
  audience: "plant maintenance teams",
  services: [
    { name: "Hydraulic seals", details: "Made to drawing" },
    { name: "Gaskets", details: "" },
  ],
  area: "Tamil Nadu",
  difference: "Same-week dispatch on stocked sizes",
  goal: "quotes",
  tone: "professional",
  contact: { phone: "+91 98400 00000", email: "sales@example.com", address: "Ambattur, Chennai" },
};

/** Pretends to be the AI: writes every slot, and slips in a few invented facts. */
const lyingAi: AiClient = {
  async draft(req: DraftRequest) {
    const slots: Record<string, string> = {};
    for (const s of req.slots) slots[s.key] = `${s.context.page} text for ${s.kind}`;
    slots["/::home-hero::text"] = "Seals for 40 tonne presses, delivered across Tamil Nadu.";
    slots["/::home-hero::buttonText"] = "Get 20% off today";
    slots["/about::about-story::text"] = "ISO certified since 1998, the leading seal maker.";
    slots["/::home-capabilities::items.0.description"] = "Priced from ₹500 per piece.";
    slots["/::not-a-slot::text"] = "should be ignored";
    slots["/::@seo::description"] = "<b>Seals</b> and gaskets.";
    return { slots, usage: { inputTokens: 900, outputTokens: 300 }, provider: "test", model: "test", practice: true };
  },
  rewrite: async () => ({ fields: {}, note: "", usage: { inputTokens: 0, outputTokens: 0 }, provider: "test", model: "test", practice: true }),
  isOnline: async () => true,
};

/** Set up, but the service is not running. */
const offlineAi: AiClient = {
  draft: async () => {
    throw new AiOfflineError("not reachable");
  },
  rewrite: async () => {
    throw new AiOfflineError("not reachable");
  },
  isOnline: async () => false,
};

describe("fact guard (unit)", () => {
  const owner = "We make seals for 40 tonne presses. ISO 9001 certified.";
  it("allows numbers and claims the owner gave", () => {
    expect(unsupportedClaims("Seals for 40 tonne presses, ISO 9001 certified.", owner)).toEqual([]);
  });
  it("flags numbers, prices and claims the owner did not give", () => {
    expect(unsupportedClaims("Since 1998", owner)).toEqual(expect.arrayContaining(["number “1998”", "claim “since”"]));
    expect(unsupportedClaims("From $5", owner)).toEqual(expect.arrayContaining(["price “$”"]));
    expect(unsupportedClaims("The best seals", owner)).toEqual(["claim “best”"]);
    expect(unsupportedClaims("Made for 4 presses", owner)).toEqual(["number “4”"]);
  });

  it("applies only allowed slots, keeps service names, and copies contact details", () => {
    const content = buildInitialContent(industrialSupplier, "Maxseal");
    const req = buildDraftRequest({ name: "Maxseal", type: "B2B", industry: null }, content, facts, industrialSupplier.offerSections);
    // Facts sections are never offered to the AI.
    expect(req.slots.some((s) => /testimonials|pricing|stats|gallery/.test(s.key))).toBe(false);

    const out = applyDraft(content, req, { slots: { "/::home-capabilities::items.0.description": "Any size you need." } }, industrialSupplier.offerSections);
    const home = out.content.pages.find((p) => p.slug === "/")!;
    const caps = home.sections.find((s) => s.id === "home-capabilities")!;
    expect(caps.type === "services" && caps.content.items).toEqual([
      { title: "Hydraulic seals", description: "Any size you need." },
      { title: "Gaskets", description: "" },
    ]);
    // The "Sectors we serve" list is not an offer section, so it stays for the owner.
    const sectors = out.content.pages.find((p) => p.slug === "/about")!.sections.find((s) => s.id === "about-sectors")!;
    expect(sectors.type === "services" && sectors.content.items).toEqual([]);
    // A contact section was added to the Contact page with the owner's own details.
    const loc = out.content.pages.find((p) => p.slug === "/contact")!.sections.find((s) => s.type === "location")!;
    expect(loc.type === "location" && loc.content).toMatchObject({ phone: "+91 98400 00000", email: "sales@example.com", placeholder: false });
  });
});

describe("AI draft endpoint", () => {
  let a: string;
  let b: string;
  let siteA: string;

  async function signUp(tag: string) {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ businessName: `${tag} Ltd`, businessType: "B2B", name: tag, email: `${tag}@example.com`, password: "password123" });
    expect(res.status).toBe(201);
    return res.body.accessToken as string;
  }

  beforeAll(async () => {
    a = await signUp("aidraft-a");
    b = await signUp("aidraft-b");
    const site = await request(app).post("/api/sites").set(auth(a)).send({ name: "A", subdomain: "aidraft-a", layoutKey: "industrial-supplier" });
    expect(site.status).toBe(201);
    siteA = site.body.id;
  });

  beforeEach(async () => {
    setAiClient(lyingAi);
    await prisma.aiUsage.deleteMany({});
  });

  afterAll(async () => {
    setAiClient(null);
    await prisma.$disconnect();
  });

  it("returns 501 when the AI service is not set up", async () => {
    setAiClient(null);
    expect((await request(app).get("/api/ai/status").set(auth(a))).body.available).toBe(false);
    const res = await request(app).post(`/api/ai/sites/${siteA}/draft`).set(auth(a)).send({ facts });
    expect(res.status).toBe(501);
  });

  it("writes a draft, drops invented facts, and saves nothing", async () => {
    const before = await prisma.siteVersion.count({ where: { siteId: siteA } });
    const res = await request(app).post(`/api/ai/sites/${siteA}/draft`).set(auth(a)).send({ facts });
    expect(res.status).toBe(200);

    const home = res.body.content.pages.find((p: { slug: string }) => p.slug === "/");
    const hero = home.sections.find((s: { id: string }) => s.id === "home-hero");
    expect(hero.content.text).toBe("Seals for 40 tonne presses, delivered across Tamil Nadu.");
    expect(hero.content.placeholder).toBe(false);
    // "20% off" was invented, so the layout's button text stays.
    expect(hero.content.buttonText).toBe("Request a quote");
    // The invented price is dropped; the owner's own note is used instead.
    const caps = home.sections.find((s: { id: string }) => s.id === "home-capabilities");
    expect(caps.content.items[0]).toEqual({ title: "Hydraulic seals", description: "Made to drawing" });
    // Markup is stripped.
    expect(home.seo.description).toBe("Seals and gaskets.");
    const about = res.body.content.pages.find((p: { slug: string }) => p.slug === "/about").sections[0];
    expect(about.content.placeholder).toBe(true);

    const reasons = res.body.skipped.map((s: { key: string }) => s.key);
    expect(reasons).toEqual(expect.arrayContaining(["/::home-hero::buttonText", "/about::about-story::text", "/::home-capabilities::items.0.description"]));
    expect(res.body.practice).toBe(true);

    // Not saved: the owner reviews it in the editor first.
    expect(await prisma.siteVersion.count({ where: { siteId: siteA } })).toBe(before);
    // Usage recorded, answers remembered for next time.
    expect(await prisma.aiUsage.count({ where: { action: "site.draft" } })).toBe(1);
    const biz = await request(app).get("/api/business").set(auth(a));
    expect(biz.body.facts.summary).toBe(facts.summary);
  });

  it("says the writer is offline when the service is not running", async () => {
    setAiClient(offlineAi);
    const status = await request(app).get("/api/ai/status").set(auth(a));
    expect(status.body).toMatchObject({ available: true, online: false });
    const res = await request(app).post(`/api/ai/sites/${siteA}/draft`).set(auth(a)).send({ facts });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("AI_OFFLINE");
    // Nothing was used up.
    expect(await prisma.aiUsage.count()).toBe(0);
  });

  it("shows the AI service's own reason when it gives one", async () => {
    const limitAi: AiClient = {
      ...offlineAi,
      draft: async () => {
        throw new AiServiceError(503, "The AI writer's free daily limit is used up. Try again later.");
      },
      isOnline: async () => true,
    };
    setAiClient(limitAi);
    const res = await request(app).post(`/api/ai/sites/${siteA}/draft`).set(auth(a)).send({ facts });
    expect(res.status).toBe(502);
    expect(res.body.error).toMatchObject({ code: "AI_UNAVAILABLE", message: "The AI writer's free daily limit is used up. Try again later." });
    expect(await prisma.aiUsage.count()).toBe(0);
  });

  it("another business cannot draft A's site", async () => {
    const res = await request(app).post(`/api/ai/sites/${siteA}/draft`).set(auth(b)).send({ facts });
    expect(res.status).toBe(404);
  });

  it("enforces the daily limit", async () => {
    const owner = await prisma.site.findUniqueOrThrow({ where: { id: siteA }, select: { businessId: true } });
    await prisma.aiUsage.createMany({ data: Array.from({ length: 5 }, () => ({ businessId: owner.businessId, action: "site.draft", tokens: 10 })) });
    const res = await request(app).post(`/api/ai/sites/${siteA}/draft`).set(auth(a)).send({ facts });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe("AI_DAILY_LIMIT");
  });

  it("rejects facts that are too thin", async () => {
    const res = await request(app).post(`/api/ai/sites/${siteA}/draft`).set(auth(a)).send({ facts: { ...facts, summary: "seals" } });
    expect(res.status).toBe(400);
  });
});
