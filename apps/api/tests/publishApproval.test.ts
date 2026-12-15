import { LAYOUTS, buildInitialContent, reviewSite, showsOnLiveSite, type SiteContent } from "@siteryze/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

const app = createApp();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

describe("reviewSite", () => {
  const layout = LAYOUTS.find((l) => l.key === "fitness-studio")!;
  const starter = buildInitialContent(layout, "Peak Fitness");

  it("counts placeholder sections as hidden, and lists no facts while they are empty", () => {
    const review = reviewSite(starter, { siteName: "Peak Fitness", logoMediaId: null });
    const sections = starter.pages.flatMap((p) => p.sections);
    const hidden = review.pages.reduce((n, p) => n + p.hidden.length, 0);
    expect(hidden).toBe(sections.filter((s) => !showsOnLiveSite(s)).length);
    expect(hidden).toBeGreaterThan(0);
    expect(review.facts).toEqual([]);
  });

  it("asks the owner to vouch for quotes and numbers once they are filled in", () => {
    const withQuotes = LAYOUTS.find((l) => buildInitialContent(l, "X").pages.some((p) => p.sections.some((s) => s.type === "testimonials")))!;
    const content: SiteContent = buildInitialContent(withQuotes, "Peak Fitness");
    const page = content.pages.find((p) => p.sections.some((s) => s.type === "testimonials"))!;
    const quotes = page.sections.find((s) => s.type === "testimonials")!;
    if (quotes.type !== "testimonials") throw new Error("unreachable");
    quotes.content.placeholder = false;
    quotes.content.items = [{ quote: "Great coaches.", name: "Asha", role: "Member" }];

    const review = reviewSite(content, { siteName: "Peak Fitness", logoMediaId: null });
    expect(review.facts).toEqual([{ slug: page.slug, pageTitle: page.title, sectionId: quotes.id, type: "testimonials", label: "Testimonials" }]);
  });

  it("warns when there is no enquiry form or a page would be empty", () => {
    const content: SiteContent = structuredClone(starter);
    for (const p of content.pages) p.sections = p.sections.filter((s) => s.type !== "enquiryForm");
    const contact = content.pages.find((p) => p.slug !== "/")!;
    contact.sections = contact.sections.map((s) => ({ ...s, content: { ...s.content, placeholder: true } }) as typeof s);

    const texts = reviewSite(content, { siteName: "Peak Fitness", logoMediaId: null }).notes.filter((n) => n.level === "warn").map((n) => n.text);
    expect(texts.some((t) => t.includes("no enquiry form"))).toBe(true);
    expect(texts.some((t) => t.includes(`“${contact.title}” will look empty`))).toBe(true);
  });
});

describe("approve and publish", () => {
  let token: string;
  let siteId: string;

  const draft = async () => (await request(app).get(`/api/sites/${siteId}`).set(auth(token))).body.draft as { id: string; savedAt: string; content: SiteContent };
  const publish = (body: object) => request(app).post(`/api/sites/${siteId}/publish`).set(auth(token)).send(body);
  const liveTitle = async () => {
    const res = await request(app).get("/api/public/sites/approval-test");
    return res.status === 200 ? res.body.content.pages[0].sections[0].content.title : null;
  };
  async function saveTitle(title: string, autosave = false) {
    const { content } = await draft();
    content.pages[0].sections[0].content = { ...content.pages[0].sections[0].content, title } as never;
    await request(app).put(`/api/sites/${siteId}/draft`).set(auth(token)).send({ content, autosave }).expect(200);
  }

  beforeAll(async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ businessName: "Approval Ltd", businessType: "B2B", name: "Priya Approver", email: "approver@example.com", password: "password123" });
    token = res.body.accessToken;
    const site = await request(app).post("/api/sites").set(auth(token)).send({ name: "Approval", subdomain: "approval-test", layoutKey: "industrial-supplier" });
    siteId = site.body.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("refuses to publish without the owner's approval", async () => {
    const d = await draft();
    expect((await publish({ versionId: d.id, savedAt: d.savedAt })).status).toBe(400);
    expect((await publish({ versionId: d.id, savedAt: d.savedAt, approved: false })).status).toBe(400);
    expect(await liveTitle()).toBeNull();
  });

  it("publishes the reviewed draft and records who approved it", async () => {
    await saveTitle("Reviewed headline");
    const d = await draft();
    const res = await publish({ versionId: d.id, savedAt: d.savedAt, approved: true });
    expect(res.status).toBe(200);
    expect(res.body.publishedVersionId).toBe(d.id);
    expect(await liveTitle()).toBe("Reviewed headline");

    const versions = (await request(app).get(`/api/sites/${siteId}/versions`).set(auth(token))).body;
    const live = versions.find((v: { id: string }) => v.id === d.id);
    expect(live.approvedBy).toBe("Priya Approver");
    expect(new Date(live.approvedAt).getTime()).toBeGreaterThan(Date.now() - 60_000);
  });

  it("refuses if an autosave changed the draft after the review", async () => {
    await saveTitle("Second review");
    const reviewed = await draft();
    await saveTitle("Edited in another tab", true);
    expect((await draft()).id).toBe(reviewed.id); // same version, rewritten in place

    const res = await publish({ versionId: reviewed.id, savedAt: reviewed.savedAt, approved: true });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("DRAFT_CHANGED");
    expect(await liveTitle()).toBe("Reviewed headline");
  });

  it("refuses if a newer draft was saved after the review", async () => {
    const reviewed = await draft();
    await saveTitle("Newer save");
    const res = await publish({ versionId: reviewed.id, savedAt: reviewed.savedAt, approved: true });
    expect(res.status).toBe(409);
    expect(await liveTitle()).toBe("Reviewed headline");

    const current = await draft();
    expect((await publish({ versionId: current.id, savedAt: current.savedAt, approved: true })).status).toBe(200);
    expect(await liveTitle()).toBe("Newer save");
  });
});
