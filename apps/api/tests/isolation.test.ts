import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { setCrmClient } from "../src/integrations/leadryze";
import { approveAndPublish } from "./helpers";
import { prisma } from "../src/lib/prisma";

/**
 * Stage 1 "done when": two different businesses can create and save sites
 * without seeing each other's information.
 */
const app = createApp();
const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

async function signUp(tag: string, type: "B2B" | "B2C") {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ businessName: `${tag} Ltd`, businessType: type, name: tag, email: `${tag}@example.com`, password: "password123" });
  expect(res.status).toBe(201);
  return { token: res.body.accessToken as string, cookie: res.headers["set-cookie"] as unknown as string[] };
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

let a: { token: string; cookie: string[] };
let b: { token: string; cookie: string[] };
let siteA: string;
let mediaA: string;

beforeAll(async () => {
  a = await signUp("alpha", "B2B");
  b = await signUp("bravo", "B2C");

  const site = await request(app)
    .post("/api/sites")
    .set(auth(a.token))
    .send({ name: "Alpha site", subdomain: "alpha-pumps", layoutKey: "industrial-supplier" });
  expect(site.status).toBe(201);
  siteA = site.body.id;

  const media = await request(app).post("/api/media").set(auth(a.token)).attach("file", PNG_1PX, "logo.png");
  expect(media.status).toBe(201);
  mediaA = media.body.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("auth", () => {
  it("rejects requests without a token", async () => {
    expect((await request(app).get("/api/sites")).status).toBe(401);
  });

  it("rejects a tampered token", async () => {
    expect((await request(app).get("/api/sites").set(auth(a.token + "x"))).status).toBe(401);
  });

  it("refresh rotates the token, and reusing the old one fails", async () => {
    const first = await request(app).post("/api/auth/refresh").set("Cookie", a.cookie);
    expect(first.status).toBe(200);
    expect(first.body.accessToken).toBeTruthy();
    const reused = await request(app).post("/api/auth/refresh").set("Cookie", a.cookie);
    expect(reused.status).toBe(401);
  });

  it("does not reveal whether an email exists", async () => {
    const wrongPw = await request(app).post("/api/auth/login").send({ email: "alpha@example.com", password: "nope-nope" });
    const noUser = await request(app).post("/api/auth/login").send({ email: "ghost@example.com", password: "nope-nope" });
    expect(wrongPw.status).toBe(401);
    expect(noUser.body).toEqual(wrongPw.body);
  });
});

describe("business isolation", () => {
  it("B does not see A's sites in its list", async () => {
    const res = await request(app).get("/api/sites").set(auth(b.token));
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("B cannot read, edit, list versions of, or publish A's site", async () => {
    expect((await request(app).get(`/api/sites/${siteA}`).set(auth(b.token))).status).toBe(404);
    expect((await request(app).get(`/api/sites/${siteA}/versions`).set(auth(b.token))).status).toBe(404);
    expect((await request(app).post(`/api/sites/${siteA}/publish`).set(auth(b.token)).send({ versionId: "x", savedAt: new Date().toISOString(), approved: true })).status).toBe(404);

    const own = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    const save = await request(app).put(`/api/sites/${siteA}/draft`).set(auth(b.token)).send({ content: own.body.draft.content });
    expect(save.status).toBe(404);
  });

  it("B cannot see or delete A's media", async () => {
    const list = await request(app).get("/api/media").set(auth(b.token));
    expect(list.body).toEqual([]);
    expect((await request(app).delete(`/api/media/${mediaA}`).set(auth(b.token))).status).toBe(404);
  });

  it("a businessId sent in the body is ignored", async () => {
    const own = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    const res = await request(app)
      .post("/api/sites")
      .set(auth(b.token))
      .send({ name: "Sneaky", subdomain: "bravo-sneaky", layoutKey: "fitness-studio", businessId: own.body.site.businessId });
    expect(res.status).toBe(201);
    const row = await prisma.site.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(row.businessId).not.toBe(own.body.site.businessId);
  });
});

describe("drafts and publishing", () => {
  it("creates the site from the layout with the business name filled in", async () => {
    const res = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    const home = res.body.draft.content.pages.find((p: { slug: string }) => p.slug === "/");
    expect(home.sections[0].content.title).toBe("alpha Ltd");
  });

  it("rejects content that breaks the section schema", async () => {
    const bad = { pages: [{ slug: "/", title: "Home", seo: { title: "", description: "" }, sections: [{ type: "script", id: "x", content: {} }] }] };
    const res = await request(app).put(`/api/sites/${siteA}/draft`).set(auth(a.token)).send({ content: bad });
    expect(res.status).toBe(400);
  });

  it("keeps a draft private until publish, then serves only the published version", async () => {
    expect((await request(app).get("/api/public/sites/alpha-pumps")).status).toBe(404);

    const own = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    const content = structuredClone(own.body.draft.content);
    content.pages[0].sections[0].content.title = "Version one";
    await request(app).put(`/api/sites/${siteA}/draft`).set(auth(a.token)).send({ content }).expect(200);
    expect((await approveAndPublish(app, siteA, a.token)).status).toBe(200);

    content.pages[0].sections[0].content.title = "Unpublished edit";
    await request(app).put(`/api/sites/${siteA}/draft`).set(auth(a.token)).send({ content }).expect(200);

    const pub = await request(app).get("/api/public/sites/alpha-pumps");
    expect(pub.status).toBe(200);
    expect(pub.body.content.pages[0].sections[0].content.title).toBe("Version one");

    const versions = await request(app).get(`/api/sites/${siteA}/versions`).set(auth(a.token));
    expect(versions.body.length).toBe(3);
  });
});

describe("media", () => {
  it("rejects a file that is not really an image", async () => {
    const res = await request(app)
      .post("/api/media")
      .set(auth(a.token))
      .attach("file", Buffer.from("MZ fake exe"), { filename: "photo.png", contentType: "image/png" });
    expect(res.status).toBe(400);
  });

  it("serves an uploaded image by id", async () => {
    const res = await request(app).get(`/api/media/${mediaA}/file`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("image/png");
  });
});

describe("logo", () => {
  it("sets an uploaded image as the logo and shows it on the site and the public page", async () => {
    const res = await request(app).put("/api/business/logo").set(auth(a.token)).send({ mediaId: mediaA });
    expect(res.status).toBe(200);
    expect(res.body.logoMediaId).toBe(mediaA);

    const site = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    expect(site.body.logoMediaId).toBe(mediaA);
    const pub = await request(app).get("/api/public/sites/alpha-pumps");
    expect(pub.body.logoMediaId).toBe(mediaA);
  });

  it("saves the logo shape, size and fit, and shows them on the site and the public page", async () => {
    const before = await request(app).get("/api/business").set(auth(a.token));
    expect(before.body.logoStyle).toEqual({ shape: "original", size: "md", fit: "fill" });

    const style = { shape: "circle", size: "lg", fit: "fit" };
    const res = await request(app).put("/api/business/logo/style").set(auth(a.token)).send(style);
    expect(res.status).toBe(200);
    expect(res.body.logoStyle).toEqual(style);

    const site = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    expect(site.body.logoStyle).toEqual(style);
    const pub = await request(app).get("/api/public/sites/alpha-pumps");
    expect(pub.body.logoStyle).toEqual(style);

    // Only A's business changed.
    const other = await request(app).get("/api/business").set(auth(b.token));
    expect(other.body.logoStyle).toEqual({ shape: "original", size: "md", fit: "fill" });
  });

  it("refuses unknown or incomplete logo styles", async () => {
    for (const body of [{ shape: "star", size: "md", fit: "fill" }, { shape: "circle" }, { shape: "circle", size: "md", fit: "fill", extra: 1 }]) {
      const res = await request(app).put("/api/business/logo/style").set(auth(a.token)).send(body);
      expect(res.status).toBe(400);
    }
    const noAuth = await request(app).put("/api/business/logo/style").send({ shape: "circle", size: "md", fit: "fill" });
    expect(noAuth.status).toBe(401);
  });

  it("B cannot use A's file as its logo", async () => {
    const res = await request(app).put("/api/business/logo").set(auth(b.token)).send({ mediaId: mediaA });
    expect(res.status).toBe(404);
  });

  it("refuses CRM import when the business is not linked to LeadRyze", async () => {
    const res = await request(app).post("/api/business/logo/import-crm").set(auth(b.token));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("CRM_NOT_LINKED");
  });

  it("imports the logo from LeadRyze for a linked business", async () => {
    const me = await request(app).get("/api/business").set(auth(b.token));
    await prisma.business.update({ where: { id: me.body.id }, data: { crmTenantId: "lr-tenant-1" } });

    setCrmClient(null);
    expect((await request(app).post("/api/business/logo/import-crm").set(auth(b.token))).status).toBe(501);

    const asked: string[] = [];
    setCrmClient({ fetchLogo: async (id) => (asked.push(id), { data: PNG_1PX, filename: "logo.png" }) });
    const res = await request(app).post("/api/business/logo/import-crm").set(auth(b.token));
    expect(res.status).toBe(200);
    expect(res.body.logoMediaId).toBeTruthy();
    expect(asked).toEqual(["lr-tenant-1"]);
  });

  it("rejects a CRM logo that is not a real image", async () => {
    setCrmClient({ fetchLogo: async () => ({ data: Buffer.from("<script>alert(1)</script>"), filename: "logo.svg" }) });
    const res = await request(app).post("/api/business/logo/import-crm").set(auth(b.token));
    expect(res.status).toBe(400);
    setCrmClient(null);
  });

  it("deleting the logo file clears the logo", async () => {
    await request(app).delete(`/api/media/${mediaA}`).set(auth(a.token)).expect(204);
    const me = await request(app).get("/api/business").set(auth(a.token));
    expect(me.body.logoMediaId).toBeNull();
  });
});

describe("version restore", () => {
  it("returns one version's content to its owner only", async () => {
    const versions = await request(app).get(`/api/sites/${siteA}/versions`).set(auth(a.token));
    const oldest = versions.body.at(-1).id;

    const own = await request(app).get(`/api/sites/${siteA}/versions/${oldest}`).set(auth(a.token));
    expect(own.status).toBe(200);
    expect(own.body.content.pages.length).toBeGreaterThan(0);

    expect((await request(app).get(`/api/sites/${siteA}/versions/${oldest}`).set(auth(b.token))).status).toBe(404);
  });
});

describe("create site", () => {
  it("explains when a web address is already taken", async () => {
    const res = await request(app)
      .post("/api/sites")
      .set(auth(b.token))
      .send({ name: "Copycat", subdomain: "alpha-pumps", layoutKey: "fitness-studio" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("SUBDOMAIN_TAKEN");
    expect(res.body.error.message).toContain("alpha-pumps.siteryze.com");
  });

  it("returns the theme with each site for dashboard previews", async () => {
    const res = await request(app).get("/api/sites").set(auth(a.token));
    expect(res.body[0].theme.primary).toMatch(/^#/);
  });
});

describe("enquiries", () => {
  // The starter "Contact" page form: name, email (required), phone, message.
  const send = (sub: string, values: object, ip = "203.0.113.10", extra: object = {}) =>
    request(app)
      .post(`/api/public/sites/${sub}/enquiries`)
      .set("X-Forwarded-For", ip)
      .send({ formId: "contact-enquiry", values, ...extra });

  it("refuses enquiries for a site that is not published", async () => {
    expect((await send("bravo-sneaky", { email: "x@example.com" })).status).toBe(404);
  });

  it("refuses a form id that is not on the published site", async () => {
    const res = await request(app).post("/api/public/sites/alpha-pumps/enquiries").send({ formId: "no-such-form", values: { email: "x@example.com" } });
    expect(res.status).toBe(404);
  });

  it("enforces the form's required fields, with a message per field", async () => {
    const res = await send("alpha-pumps", { name: "No contact" });
    expect(res.status).toBe(400);
    expect(res.body.error.issues).toEqual([{ path: "email", message: "This is required" }]);
  });

  it("stores an enquiry for the business that owns the site", async () => {
    const res = await send("alpha-pumps", { name: "Visitor One", email: "Visitor@Example.com", message: "Price for 20 pumps?" }, undefined, { businessId: "someone-else" });
    expect(res.status).toBe(201);

    const inbox = await request(app).get("/api/enquiries").set(auth(a.token));
    expect(inbox.body.unreadCount).toBe(1);
    expect(inbox.body.items[0]).toMatchObject({ name: "Visitor One", email: "visitor@example.com", readAt: null });
    expect(inbox.body.items[0].site.subdomain).toBe("alpha-pumps");
  });

  it("silently drops bots that fill the hidden field", async () => {
    const res = await send("alpha-pumps", { email: "bot@spam.test" }, undefined, { website: "http://spam.test" });
    expect(res.status).toBe(201);
    const inbox = await request(app).get("/api/enquiries").set(auth(a.token));
    expect(inbox.body.items.some((e: { email: string }) => e.email === "bot@spam.test")).toBe(false);
  });

  it("rate-limits one visitor flooding one site", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) statuses.push((await send("alpha-pumps", { email: `flood${i}@example.com` }, "198.51.100.7")).status);
    expect(statuses.slice(0, 5)).toEqual([201, 201, 201, 201, 201]);
    expect(statuses.at(-1)).toBe(429);
  });

  it("keeps each business's inbox private", async () => {
    const mine = await request(app).get("/api/enquiries").set(auth(a.token));
    const id = mine.body.items[0].id;
    const theirs = await request(app).get("/api/enquiries").set(auth(b.token));
    expect(theirs.body.items).toEqual([]);
    expect((await request(app).patch(`/api/enquiries/${id}`).set(auth(b.token)).send({ read: true })).status).toBe(404);
    expect((await request(app).delete(`/api/enquiries/${id}`).set(auth(b.token))).status).toBe(404);
  });

  it("marks an enquiry read and deletes it", async () => {
    const before = await request(app).get("/api/enquiries").set(auth(a.token));
    const id = before.body.items[0].id;
    const read = await request(app).patch(`/api/enquiries/${id}`).set(auth(a.token)).send({ read: true });
    expect(read.body.readAt).toBeTruthy();
    const after = await request(app).get("/api/enquiries").set(auth(a.token));
    expect(after.body.unreadCount).toBe(before.body.unreadCount - 1);
    await request(app).delete(`/api/enquiries/${id}`).set(auth(a.token)).expect(204);
  });
});

describe("pages", () => {
  async function draftWith(extraPages: object[]) {
    const own = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    const content = structuredClone(own.body.draft.content);
    content.pages.push(...extraPages);
    return request(app).put(`/api/sites/${siteA}/draft`).set(auth(a.token)).send({ content });
  }
  const page = (slug: string) => ({ slug, title: "Extra", seo: { title: "", description: "" }, sections: [] });

  it("accepts a new page", async () => {
    expect((await draftWith([page("/our-team")])).status).toBe(200);
  });

  it("rejects reserved and duplicate page addresses", async () => {
    expect((await draftWith([page("/api")])).status).toBe(400);
    expect((await draftWith([page("/s")])).status).toBe(400);
    expect((await draftWith([page("/our-team"), page("/our-team")])).status).toBe(400);
  });

  it("caps a site at 10 pages", async () => {
    const own = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    const extra = Array.from({ length: 11 - own.body.draft.content.pages.length }, (_, i) => page(`/extra-${i}`));
    expect((await draftWith(extra)).status).toBe(400);
  });
});

describe("autosave", () => {
  async function current() {
    const res = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    return { content: res.body.draft.content, siteRow: res.body.site };
  }
  const versionCount = async () => (await request(app).get(`/api/sites/${siteA}/versions`).set(auth(a.token))).body.length;

  it("groups autosaves into the current unpublished draft", async () => {
    const { content } = await current();
    await request(app).put(`/api/sites/${siteA}/draft`).set(auth(a.token)).send({ content }).expect(200); // fresh draft
    const before = await versionCount();
    content.pages[0].sections[0].content.title = "Autosave one";
    await request(app).put(`/api/sites/${siteA}/draft`).set(auth(a.token)).send({ content, autosave: true }).expect(200);
    content.pages[0].sections[0].content.title = "Autosave two";
    await request(app).put(`/api/sites/${siteA}/draft`).set(auth(a.token)).send({ content, autosave: true }).expect(200);
    expect(await versionCount()).toBe(before);
    expect((await current()).content.pages[0].sections[0].content.title).toBe("Autosave two");
  });

  it("never edits the live version: autosave after publish starts a new draft", async () => {
    expect((await approveAndPublish(app, siteA, a.token)).status).toBe(200);
    const live = (await request(app).get("/api/public/sites/alpha-pumps")).body.content.pages[0].sections[0].content.title;
    const before = await versionCount();
    const { content } = await current();
    content.pages[0].sections[0].content.title = "After publish";
    await request(app).put(`/api/sites/${siteA}/draft`).set(auth(a.token)).send({ content, autosave: true }).expect(200);
    expect(await versionCount()).toBe(before + 1);
    expect((await request(app).get("/api/public/sites/alpha-pumps")).body.content.pages[0].sections[0].content.title).toBe(live);
  });
});

describe("new section types", () => {
  it("accepts filled-in testimonials, faq, pricing, stats, cta and location sections", async () => {
    const { body } = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    const content = body.draft.content;
    content.pages[0].sections.push(
      { type: "testimonials", id: "t1", content: { heading: "Reviews", items: [{ quote: "Great", name: "Ravi", role: "" }] } },
      { type: "faq", id: "f1", content: { heading: "FAQ", intro: "", items: [{ question: "Open Sunday?", answer: "Yes" }] } },
      { type: "pricing", id: "p1", content: { heading: "Plans", intro: "", plans: [{ name: "Basic", price: "₹999", period: "/month", features: ["Gym"], highlighted: true, buttonText: "Join" }] } },
      { type: "stats", id: "s1", content: { heading: "", items: [{ value: "25+", label: "Years" }] } },
      { type: "cta", id: "c1", content: { heading: "Ready?", text: "", buttonText: "Contact", buttonPage: "/contact" } },
      { type: "location", id: "l1", content: { heading: "Visit", address: "1 Main St", phone: "+91 98", email: "", hours: [{ days: "Mon–Fri", time: "9–6" }] } },
    );
    const res = await request(app).put(`/api/sites/${siteA}/draft`).set(auth(a.token)).send({ content });
    expect(res.body.error?.issues ?? []).toEqual([]);
    expect(res.status).toBe(200);
  });

  it("rejects a bad email in a location section", async () => {
    const { body } = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    const content = body.draft.content;
    content.pages[0].sections.push({ type: "location", id: "l2", content: { heading: "Visit", address: "", phone: "", email: "not-an-email", hours: [] } });
    expect((await request(app).put(`/api/sites/${siteA}/draft`).set(auth(a.token)).send({ content })).status).toBe(400);
  });
});

describe("custom form fields", () => {
  const customFields = [
    { id: "email", label: "Email", type: "email", required: true },
    { id: "field-size", label: "Team size", type: "number", required: true },
    { id: "field-plan", label: "Plan", type: "select", required: true, options: ["Basic", "Pro"] },
    { id: "field-start", label: "Start date", type: "date", required: false },
    { id: "field-terms", label: "I agree to be contacted", type: "checkbox", required: true },
  ];

  async function publishFormWith(fields: object[]) {
    const own = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    const content = structuredClone(own.body.draft.content);
    const contact = content.pages.find((p: { slug: string }) => p.slug === "/contact");
    contact.sections = contact.sections.map((s: { type: string; content: object }) => (s.type === "enquiryForm" ? { ...s, content: { ...s.content, fields } } : s));
    const saved = await request(app).put(`/api/sites/${siteA}/draft`).set(auth(a.token)).send({ content });
    if (saved.status !== 200) return saved;
    return approveAndPublish(app, siteA, a.token);
  }
  const submit = (values: object) =>
    request(app).post("/api/public/sites/alpha-pumps/enquiries").set("X-Forwarded-For", "192.0.2.50").send({ formId: "contact-enquiry", values });

  it("old forms with plain field names still load as field objects", async () => {
    // Write an old-style form straight into the database, as sites saved before this change have.
    const site = await prisma.site.findUniqueOrThrow({ where: { id: siteA } });
    const version = await prisma.siteVersion.findUniqueOrThrow({ where: { id: site.draftVersionId! } });
    const legacy = structuredClone(version.content) as { pages: { slug: string; sections: { type: string; content: { fields: unknown } }[] }[] };
    legacy.pages.find((p) => p.slug === "/contact")!.sections[0].content.fields = ["name", "email", "message"];
    await prisma.siteVersion.update({ where: { id: version.id }, data: { content: legacy as object } });

    const own = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    const fields = own.body.draft.content.pages.find((p: { slug: string }) => p.slug === "/contact").sections[0].content.fields;
    expect(fields).toEqual([
      { id: "name", label: "Your name", type: "text", required: false },
      { id: "email", label: "Email", type: "email", required: false },
      { id: "message", label: "Message", type: "textarea", required: false },
    ]);
  });

  it("rejects a form without email or phone, and a dropdown without options", async () => {
    expect((await publishFormWith([{ id: "field-a", label: "Name", type: "text", required: false }])).status).toBe(400);
    expect((await publishFormWith([{ id: "email", label: "Email", type: "email", required: true }, { id: "field-p", label: "Plan", type: "select", required: false, options: [] }])).status).toBe(400);
  });

  it("checks each field type and stores custom answers", async () => {
    expect((await publishFormWith(customFields)).status).toBe(200);

    const bad = await submit({ email: "a@b.co", "field-size": "lots", "field-plan": "Gold", "field-terms": false });
    expect(bad.status).toBe(400);
    expect(bad.body.error.issues.map((i: { path: string }) => i.path).sort()).toEqual(["field-plan", "field-size", "field-terms"]);

    const good = await submit({ email: "Buyer@Example.com", "field-size": "12", "field-plan": "Pro", "field-start": "2026-12-01", "field-terms": true, "field-unknown": "ignored" });
    expect(good.status).toBe(201);

    const inbox = await request(app).get("/api/enquiries").set(auth(a.token));
    const latest = inbox.body.items[0];
    expect(latest.email).toBe("buyer@example.com");
    expect(latest.answers).toEqual([
      { label: "Team size", value: "12" },
      { label: "Plan", value: "Pro" },
      { label: "Start date", value: "2026-12-01" },
      { label: "I agree to be contacted", value: "Yes" },
    ]);
  });
});

describe("site settings", () => {
  let copyId: string;

  it("another business cannot rename, unpublish, duplicate, delete or probe A's site", async () => {
    expect((await request(app).patch(`/api/sites/${siteA}`).set(auth(b.token)).send({ name: "Hijack" })).status).toBe(404);
    expect((await request(app).post(`/api/sites/${siteA}/unpublish`).set(auth(b.token))).status).toBe(404);
    expect((await request(app).post(`/api/sites/${siteA}/duplicate`).set(auth(b.token)).send({ name: "Copy", subdomain: "stolen-copy" })).status).toBe(404);
    expect((await request(app).delete(`/api/sites/${siteA}`).set(auth(b.token)).send({ confirmSubdomain: "alpha-pumps" })).status).toBe(404);
    expect((await request(app).get("/api/sites/address-check").query({ subdomain: "anything", siteId: siteA }).set(auth(b.token))).status).toBe(404);
  });

  it("checks whether an address is free", async () => {
    const check = (subdomain: string, siteId?: string) => request(app).get("/api/sites/address-check").query({ subdomain, ...(siteId ? { siteId } : {}) }).set(auth(a.token));
    expect((await check("alpha-pumps")).body.available).toBe(false);
    expect((await check("alpha-pumps", siteA)).body.available).toBe(true); // its own address
    expect((await check("brand-new-name")).body.available).toBe(true);
    expect((await check("Bad Name!")).body.available).toBe(false);
  });

  it("renames and moves a site; the old address stops working", async () => {
    const res = await request(app).patch(`/api/sites/${siteA}`).set(auth(a.token)).send({ name: "Alpha Pumps Ltd", subdomain: "alpha-pumps-new" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: "Alpha Pumps Ltd", subdomain: "alpha-pumps-new" });
    expect((await request(app).get("/api/public/sites/alpha-pumps")).status).toBe(404);
    expect((await request(app).get("/api/public/sites/alpha-pumps-new")).status).toBe(200);
  });

  it("will not move onto an address another site uses", async () => {
    const res = await request(app).patch(`/api/sites/${siteA}`).set(auth(a.token)).send({ subdomain: "bravo-sneaky" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("SUBDOMAIN_TAKEN");
  });

  it("duplicates into a draft-only copy", async () => {
    const res = await request(app).post(`/api/sites/${siteA}/duplicate`).set(auth(a.token)).send({ name: "Alpha copy", subdomain: "alpha-copy" });
    expect(res.status).toBe(201);
    copyId = res.body.id;
    expect(res.body.publishedVersionId).toBeNull();
    const original = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    const copy = await request(app).get(`/api/sites/${copyId}`).set(auth(a.token));
    expect(copy.body.draft.content).toEqual(original.body.draft.content);
    expect((await request(app).get(`/api/sites/${copyId}/versions`).set(auth(a.token))).body.length).toBe(1);
  });

  it("unpublishes: the live site goes offline but the draft stays", async () => {
    expect((await request(app).post(`/api/sites/${siteA}/unpublish`).set(auth(a.token))).status).toBe(200);
    expect((await request(app).get("/api/public/sites/alpha-pumps-new")).status).toBe(404);
    expect((await request(app).get(`/api/sites/${siteA}`).set(auth(a.token))).body.draft).toBeTruthy();
    expect((await request(app).post(`/api/sites/${siteA}/unpublish`).set(auth(a.token))).status).toBe(400);
  });

  it("deletes only when the address is typed exactly", async () => {
    expect((await request(app).delete(`/api/sites/${copyId}`).set(auth(a.token)).send({ confirmSubdomain: "alpha-cop" })).status).toBe(400);
    expect((await request(app).delete(`/api/sites/${copyId}`).set(auth(a.token)).send({ confirmSubdomain: "alpha-copy" })).status).toBe(204);
    expect((await request(app).get(`/api/sites/${copyId}`).set(auth(a.token))).status).toBe(404);
    expect(await prisma.siteVersion.count({ where: { siteId: copyId } })).toBe(0);
  });
});

describe("seo", () => {
  it("saves a page share image and still accepts pages without one", async () => {
    const own = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    const content = structuredClone(own.body.draft.content);
    content.pages[0].seo.image = "img_abc123";
    delete content.pages[1]?.seo.image;
    const res = await request(app).put(`/api/sites/${siteA}/draft`).set(auth(a.token)).send({ content });
    expect(res.status).toBe(200);
    const after = await request(app).get(`/api/sites/${siteA}`).set(auth(a.token));
    expect(after.body.draft.content.pages[0].seo.image).toBe("img_abc123");
  });
});
