import {
  LAYOUTS,
  applyDraft,
  buildDraftRequest,
  buildInitialContent,
  emptyFacts,
  siteContentSchema,
  suggestLayoutKey,
  themeSchema,
  type BusinessFacts,
} from "@siteryze/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

const app = createApp();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

const facts: BusinessFacts = {
  ...emptyFacts(),
  summary: "We run practical courses and services for local customers.",
  services: [
    { name: "Service one", details: "" },
    { name: "Service two", details: "" },
  ],
};

describe("starter layouts", () => {
  it("covers the brief's six starting industries, 3 B2B and 3 B2C", () => {
    expect(LAYOUTS.map((l) => l.key).sort()).toEqual(
      ["consulting-it", "engineering-services", "fitness-studio", "industrial-supplier", "salon-local-services", "training-education"].sort(),
    );
    expect(LAYOUTS.filter((l) => l.type === "B2B")).toHaveLength(3);
    expect(LAYOUTS.filter((l) => l.type === "B2C")).toHaveLength(3);
  });

  for (const layout of LAYOUTS) {
    describe(layout.name, () => {
      const content = buildInitialContent(layout, 'Quote "Test" & Co');

      it("builds valid site content with unique section ids", () => {
        expect(siteContentSchema.safeParse(content).success).toBe(true);
        const ids = content.pages.flatMap((p) => p.sections.map((s) => s.id));
        expect(new Set(ids).size).toBe(ids.length);
        expect(content.pages.some((p) => p.sections.some((s) => s.type === "enquiryForm"))).toBe(true);
      });

      it("never ships made-up facts: every starter section except forms is a placeholder", () => {
        for (const s of content.pages.flatMap((p) => p.sections)) {
          if (s.type !== "enquiryForm") expect(s.content.placeholder, s.id).toBe(true);
          if (s.type === "testimonials" || s.type === "stats" || s.type === "faq" || s.type === "steps") expect(s.content.items).toEqual([]);
          if (s.type === "pricing") expect(s.content.plans).toEqual([]);
          if (s.type === "team") expect(s.content.people).toEqual([]);
        }
      });

      it("has 2 or 3 valid style directions, the first matching the layout theme", () => {
        expect(layout.directions.length).toBeGreaterThanOrEqual(2);
        expect(layout.directions.length).toBeLessThanOrEqual(3);
        expect(new Set(layout.directions.map((d) => d.key)).size).toBe(layout.directions.length);
        for (const d of layout.directions) expect(themeSchema.safeParse(d.theme).success, d.key).toBe(true);
        expect(layout.directions[0].theme).toEqual(layout.theme);
      });

      it("offer sections exist, and an AI draft fills them and stays valid", () => {
        const ids = new Set(content.pages.flatMap((p) => p.sections.map((s) => s.id)));
        for (const id of layout.offerSections ?? []) expect(ids.has(id), id).toBe(true);

        const req = buildDraftRequest({ name: "Test Co", type: layout.type, industry: layout.industry }, content, facts, layout.offerSections);
        const reply = { slots: Object.fromEntries(req.slots.map((s) => [s.key, "Plain words about the services we offer."])) };
        const result = applyDraft(content, req, reply, layout.offerSections);
        expect(siteContentSchema.safeParse(result.content).success).toBe(true);
        const offered = result.content.pages.flatMap((p) => p.sections).find((s) => s.id === layout.offerSections?.[0]);
        expect(offered?.type === "services" && offered.content.items.map((i) => i.title)).toEqual(["Service one", "Service two"]);
      });
    });
  }
});

describe("suggestLayoutKey", () => {
  const list = LAYOUTS.map((l) => ({ key: l.key, type: l.type }));
  it.each([
    ["Hydraulic seals and pumps", "B2B", "industrial-supplier"],
    ["IT consulting", "B2B", "consulting-it"],
    ["Electrical engineering contractor", "B2B", "engineering-services"],
    ["Yoga studio", "B2C", "fitness-studio"],
    ["Coaching academy for NEET", "B2C", "training-education"],
    ["Hair and beauty salon", "B2C", "salon-local-services"],
  ])("%s -> %s", (industry, type, expected) => {
    expect(suggestLayoutKey(list, { industry, type })).toBe(expected);
  });

  it("suggests nothing rather than guessing", () => {
    expect(suggestLayoutKey(list, { industry: "", type: "B2B" })).toBeNull();
    expect(suggestLayoutKey(list, { industry: "Bakery", type: "B2C" })).toBeNull();
  });
});

describe("style directions in the API", () => {
  let token: string;

  beforeAll(async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ businessName: "Style Ltd", businessType: "B2C", name: "Style", email: "style-owner@example.com", password: "password123" });
    token = res.body.accessToken;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("lists every layout with its directions", async () => {
    const res = await request(app).get("/api/layouts").set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(LAYOUTS.length);
    const salon = res.body.find((l: { key: string }) => l.key === "salon-local-services");
    expect(salon.directions.map((d: { key: string }) => d.key)).toEqual(["blush", "noir", "fresh"]);
  });

  it("uses the picked direction's theme, or the first one when none is picked", async () => {
    const picked = await request(app).post("/api/sites").set(auth(token)).send({ name: "Noir", subdomain: "style-noir", layoutKey: "salon-local-services", directionKey: "noir" });
    expect(picked.status).toBe(201);
    expect(picked.body.theme).toEqual({ primary: "#18181b", accent: "#c9a227", font: "serif", corners: "square", hero: "photo" });

    const plain = await request(app).post("/api/sites").set(auth(token)).send({ name: "Plain", subdomain: "style-plain", layoutKey: "training-education" });
    expect(plain.status).toBe(201);
    expect(plain.body.theme).toEqual(LAYOUTS.find((l) => l.key === "training-education")!.directions[0].theme);
  });

  it("rejects a direction from another layout", async () => {
    const res = await request(app).post("/api/sites").set(auth(token)).send({ name: "Mixed", subdomain: "style-mixed", layoutKey: "consulting-it", directionKey: "noir" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("UNKNOWN_DIRECTION");
  });
});
