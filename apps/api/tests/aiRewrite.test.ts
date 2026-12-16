import { checkRewrite, emptyFacts, rewriteFields, setRewriteField, type RewriteRequest, type Section } from "@siteryze/shared";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { AiOfflineError, setAiClient, type AiClient } from "../src/integrations/aiService";
import { prisma } from "../src/lib/prisma";

const app = createApp();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

const heroContent = { title: "Hydraulic seals for 40 tonne presses", text: "We make seals and gaskets. We deliver across Tamil Nadu every week.", buttonText: "Request a quote" };
const hero = { id: "home-hero", type: "hero", content: heroContent } as Section;

const hours: Section = { id: "hours", type: "location", content: { heading: "Visit us", phone: "", email: "", address: "", hours: [] } } as unknown as Section;

let lastRequest: RewriteRequest | null = null;

/** Pretends to be the AI: shortens the text, and slips in an invented claim on the button. */
const ai: AiClient = {
  draft: async () => {
    throw new Error("not used");
  },
  async rewrite(req) {
    lastRequest = req;
    return {
      fields: { text: "We make seals and gaskets.", buttonText: "Get 20% off", title: heroContent.title, notAField: "ignored" },
      note: "",
      usage: { inputTokens: 400, outputTokens: 40 },
      provider: "test",
      model: "test",
      practice: false,
    };
  },
  isOnline: async () => true,
};

describe("rewrite rules (unit)", () => {
  it("offers only wording, never facts", () => {
    expect(rewriteFields(hero).map((f) => f.key)).toEqual(["title", "text", "buttonText"]);
    expect(rewriteFields(hours)).toEqual([]);
    const faq = { id: "f", type: "faq", content: { heading: "FAQ", intro: "", items: [{ question: "Q", answer: "A" }] } } as Section;
    expect(rewriteFields(faq).map((f) => f.key)).toEqual(["heading", "intro"]);
  });

  it("keeps real changes that pass the fact guard, and allows numbers already in the section", () => {
    const out = checkRewrite(hero, "Apex", emptyFacts(), "make it shorter", {
      fields: { title: "Seals for 40 tonne presses", text: "Seals since 1998.", buttonText: "Request a quote" },
    });
    expect(out.changes).toEqual([{ key: "title", label: "Headline", before: heroContent.title, after: "Seals for 40 tonne presses" }]);
    expect(out.skipped).toEqual([{ label: "Text", reason: expect.stringContaining("1998") }]);
  });

  it("allows a fact the owner gives in the instruction itself", () => {
    const out = checkRewrite(hero, "Apex", emptyFacts(), "mention we have been open since 1998", { fields: { text: "Making seals since 1998." } });
    expect(out.changes.map((c) => c.after)).toEqual(["Making seals since 1998."]);
  });

  it("sets nested fields and ignores paths that do not exist", () => {
    const svc = { id: "s", type: "services", content: { heading: "H", intro: "", items: [{ title: "Seals", description: "old" }] } } as Section;
    const next = setRewriteField(svc, "items.0.description", "new");
    expect(next.type === "services" && next.content.items[0]).toEqual({ title: "Seals", description: "new" });
    expect(svc.type === "services" && svc.content.items[0].description).toBe("old");
    expect(setRewriteField(svc, "items.5.description", "x")).toBe(svc);
  });
});

describe("rewrite endpoint", () => {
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
    a = await signUp("airewrite-a");
    b = await signUp("airewrite-b");
    const site = await request(app).post("/api/sites").set(auth(a)).send({ name: "A", subdomain: "airewrite-a", layoutKey: "industrial-supplier" });
    expect(site.status).toBe(201);
    siteA = site.body.id;
  });

  beforeEach(async () => {
    setAiClient(ai);
    lastRequest = null;
    await prisma.aiUsage.deleteMany({});
  });

  afterAll(async () => {
    setAiClient(null);
    await prisma.$disconnect();
  });

  const ask = (token: string, body: object) => request(app).post(`/api/ai/sites/${siteA}/rewrite`).set(auth(token)).send(body);

  it("returns checked changes, drops invented claims, and saves nothing", async () => {
    const before = await prisma.siteVersion.count({ where: { siteId: siteA } });
    const res = await ask(a, { section: hero, page: "Home", instruction: "Make the text shorter" });
    expect(res.status).toBe(200);
    expect(res.body.changes).toEqual([{ key: "text", label: "Text", before: heroContent.text, after: "We make seals and gaskets." }]);
    expect(res.body.skipped).toEqual([{ label: "Button", reason: expect.stringContaining("20") }]);
    expect(res.body.rewritesLeftToday).toBe(39);
    // Only wording fields were sent, with the owner's instruction.
    expect(lastRequest?.fields.map((f) => f.key)).toEqual(["title", "text", "buttonText"]);
    expect(lastRequest?.instruction).toBe("Make the text shorter");
    expect(await prisma.siteVersion.count({ where: { siteId: siteA } })).toBe(before);
    expect(await prisma.aiUsage.count({ where: { action: "section.rewrite" } })).toBe(1);
  });

  it("refuses sections that hold only facts, without calling the AI", async () => {
    const res = await ask(a, { section: hours, page: "Contact", instruction: "Make it friendlier" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("AI_NOTHING_TO_REWRITE");
    expect(lastRequest).toBeNull();
  });

  it("checks the instruction and the section", async () => {
    expect((await ask(a, { section: hero, instruction: "" })).status).toBe(400);
    expect((await ask(a, { section: hero, instruction: "x".repeat(301) })).status).toBe(400);
    expect((await ask(a, { section: { id: "x", type: "hero", content: {} }, instruction: "Shorter" })).status).toBe(400);
  });

  it("another business cannot use A's site", async () => {
    expect((await ask(b, { section: hero, instruction: "Shorter" })).status).toBe(404);
  });

  it("says the writer is offline and uses nothing up", async () => {
    setAiClient({ ...ai, rewrite: async () => Promise.reject(new AiOfflineError("not reachable")) });
    const res = await ask(a, { section: hero, instruction: "Shorter" });
    expect(res.status).toBe(503);
    expect(await prisma.aiUsage.count()).toBe(0);
  });

  it("enforces the daily limit", async () => {
    const owner = await prisma.site.findUniqueOrThrow({ where: { id: siteA }, select: { businessId: true } });
    await prisma.aiUsage.createMany({ data: Array.from({ length: 40 }, () => ({ businessId: owner.businessId, action: "section.rewrite", tokens: 10 })) });
    const res = await ask(a, { section: hero, instruction: "Shorter" });
    expect(res.status).toBe(429);
    expect(lastRequest).toBeNull();
  });
});
