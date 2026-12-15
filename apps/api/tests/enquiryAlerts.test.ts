import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { approveAndPublish } from "./helpers";
import { prisma } from "../src/lib/prisma";
import { setMailer, type Mail, type Mailer } from "../src/mail";

const app = createApp();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Records emails instead of sending them; can be told to fail. */
const outbox: Mail[] = [];
let failNext = false;
const memoryMailer: Mailer = {
  async send(mail) {
    if (failNext) {
      failNext = false;
      throw new Error("SMTP down");
    }
    outbox.push(mail);
  },
};

let ownerA: string;
let ownerB: string;
let siteA: string;
let ip = 10;

async function signUp(tag: string) {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ businessName: `${tag} Ltd`, businessType: "B2B", name: tag, email: `${tag}@example.com`, password: "password123" });
  expect(res.status).toBe(201);
  return res.body.accessToken as string;
}

/** A visitor fills in the Contact page form. A new IP each time keeps the rate limit out of the way. */
const enquire = (values: object, sub = "alerts-a") =>
  request(app)
    .post(`/api/public/sites/${sub}/enquiries`)
    .set("X-Forwarded-For", `192.0.2.${ip++}`)
    .send({ formId: "contact-enquiry", values });

/** The email is sent after the response, so wait for it. */
const nextMail = () => vi.waitFor(() => {
  expect(outbox.length).toBeGreaterThan(0);
  return outbox.shift()!;
});

beforeAll(async () => {
  setMailer(memoryMailer);
  ownerA = await signUp("alerts-a");
  ownerB = await signUp("alerts-b");
  const site = await request(app).post("/api/sites").set(auth(ownerA)).send({ name: "Alerts A", subdomain: "alerts-a", layoutKey: "industrial-supplier" });
  siteA = site.body.id;
  expect((await approveAndPublish(app, siteA, ownerA)).status).toBe(200);
});

beforeEach(() => {
  outbox.length = 0;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("enquiry alerts", () => {
  it("emails the owner, with Reply-To set to the visitor", async () => {
    const res = await enquire({ name: "Priya", email: "priya@buyer.example", phone: "+91 90000 11111", message: "Need 200 O-rings, 40 mm" });
    expect(res.status).toBe(201);

    const mail = await nextMail();
    expect(mail.to).toEqual(["alerts-a@example.com"]);
    expect(mail.replyTo).toBe("priya@buyer.example");
    expect(mail.subject).toBe("New enquiry from Priya · Alerts A");
    expect(mail.text).toContain("Message: Need 200 O-rings, 40 mm");
    expect(mail.text).toContain("/enquiries");
  });

  it("escapes what visitors type and keeps it out of the subject's line breaks", async () => {
    await enquire({ name: "Eve\r\nBcc: victim@example.com", email: "eve@example.com", message: '<img src=x onerror="alert(1)">' });
    const mail = await nextMail();
    expect(mail.subject).not.toMatch(/[\r\n]/);
    expect(mail.html).not.toContain("<img src=x");
    expect(mail.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });

  it("uses the site's alert address when one is set", async () => {
    const res = await request(app).patch(`/api/sites/${siteA}`).set(auth(ownerA)).send({ alertEmail: "Sales@Alerts-A.example" });
    expect(res.status).toBe(200);
    expect(res.body.alertEmail).toBe("sales@alerts-a.example");

    await enquire({ email: "someone@example.com" });
    expect((await nextMail()).to).toEqual(["sales@alerts-a.example"]);

    // Clearing it goes back to the owners' sign-in emails.
    await request(app).patch(`/api/sites/${siteA}`).set(auth(ownerA)).send({ alertEmail: "" });
    await enquire({ email: "someone@example.com" });
    expect((await nextMail()).to).toEqual(["alerts-a@example.com"]);
  });

  it("sends nothing when alerts are off, but still saves the enquiry", async () => {
    await request(app).patch(`/api/sites/${siteA}`).set(auth(ownerA)).send({ alertsEnabled: false });
    expect((await enquire({ email: "quiet@example.com" })).status).toBe(201);
    await new Promise((r) => setTimeout(r, 300));
    expect(outbox).toEqual([]);
    expect(await prisma.enquiry.count({ where: { email: "quiet@example.com" } })).toBe(1);
    await request(app).patch(`/api/sites/${siteA}`).set(auth(ownerA)).send({ alertsEnabled: true });
  });

  it("a failing mail server does not fail the visitor's enquiry", async () => {
    failNext = true;
    const res = await enquire({ email: "unlucky@example.com" });
    expect(res.status).toBe(201);
    await vi.waitFor(() => expect(failNext).toBe(false));
    expect(await prisma.enquiry.count({ where: { email: "unlucky@example.com" } })).toBe(1);
  });

  it("rejects a bad alert address", async () => {
    const res = await request(app).patch(`/api/sites/${siteA}`).set(auth(ownerA)).send({ alertEmail: "not-an-email" });
    expect(res.status).toBe(400);
  });

  it("sends a test email to the owner, and only for their own site", async () => {
    const res = await request(app).post(`/api/sites/${siteA}/alerts/test`).set(auth(ownerA));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sentTo: ["alerts-a@example.com"], delivered: false });
    expect(outbox[0].subject).toBe("New enquiry from Test enquiry · Alerts A");

    const other = await request(app).post(`/api/sites/${siteA}/alerts/test`).set(auth(ownerB));
    expect(other.status).toBe(404);
    // Business B's settings cannot redirect A's alerts either.
    expect((await request(app).patch(`/api/sites/${siteA}`).set(auth(ownerB)).send({ alertEmail: "thief@example.com" })).status).toBe(404);
  });

  it("limits test emails", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 3; i++) statuses.push((await request(app).post(`/api/sites/${siteA}/alerts/test`).set(auth(ownerA))).status);
    // One was used by the previous test, so the third one here is the fourth in 10 minutes.
    expect(statuses).toEqual([200, 200, 429]);
  });
});
