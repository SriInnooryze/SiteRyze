import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { setMailer, type Mail } from "../src/mail";
import { resetEmailLimiter, resetIpLimiter } from "../src/modules/auth/passwordReset";

const app = createApp();
const outbox: Mail[] = [];
let ip = 10;

/** Each request from its own IP unless a test says otherwise. */
const forgot = (email: string, from = `198.51.100.${ip++}`) =>
  request(app).post("/api/auth/forgot-password").set("X-Forwarded-For", from).send({ email });

const tokenFrom = (mail: Mail) => {
  const m = /#token=([A-Za-z0-9_-]+)/.exec(mail.text);
  expect(m).not.toBeNull();
  return m![1];
};

const nextMail = () =>
  vi.waitFor(() => {
    expect(outbox.length).toBeGreaterThan(0);
    return outbox.shift()!;
  });

const login = (email: string, password: string) => request(app).post("/api/auth/login").send({ email, password });

let ownerCookie: string[];

beforeAll(async () => {
  setMailer({ async send(mail) { outbox.push(mail); } });
  const res = await request(app)
    .post("/api/auth/register")
    .send({ businessName: "Reset Ltd", businessType: "B2B", name: "Ravi", email: "reset-owner@example.com", password: "old-password" });
  expect(res.status).toBe(201);
  ownerCookie = res.headers["set-cookie"] as unknown as string[];
});

beforeEach(() => {
  outbox.length = 0;
  resetEmailLimiter.reset();
  resetIpLimiter.reset();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("password reset", () => {
  it("emails a link, sets the new password, signs in, and ends old sessions", async () => {
    const res = await forgot("Reset-Owner@Example.com");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });

    const mail = await nextMail();
    expect(mail.to).toEqual(["reset-owner@example.com"]);
    expect(mail.text).toContain("Hi Ravi");
    const token = tokenFrom(mail);
    // Only the hash is stored.
    expect(await prisma.passwordResetToken.count({ where: { tokenHash: token } })).toBe(0);

    expect((await request(app).post("/api/auth/reset-password/check").send({ token })).body).toEqual({ valid: true });

    const reset = await request(app).post("/api/auth/reset-password").send({ token, password: "new-password-1" });
    expect(reset.status).toBe(200);
    expect(reset.body.accessToken).toBeTruthy();
    expect(reset.body.user.email).toBe("reset-owner@example.com");

    expect((await login("reset-owner@example.com", "old-password")).status).toBe(401);
    expect((await login("reset-owner@example.com", "new-password-1")).status).toBe(200);
    // The session from before the reset no longer works.
    expect((await request(app).post("/api/auth/refresh").set("Cookie", ownerCookie)).status).toBe(401);
  });

  it("a link works only once", async () => {
    await forgot("reset-owner@example.com");
    const token = tokenFrom(await nextMail());
    expect((await request(app).post("/api/auth/reset-password").send({ token, password: "new-password-2" })).status).toBe(200);

    const again = await request(app).post("/api/auth/reset-password").send({ token, password: "attacker-pass" });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe("RESET_LINK_INVALID");
    expect((await request(app).post("/api/auth/reset-password/check").send({ token })).body).toEqual({ valid: false });
    expect((await login("reset-owner@example.com", "new-password-2")).status).toBe(200);
  });

  it("asking again cancels the older link", async () => {
    await forgot("reset-owner@example.com");
    const first = tokenFrom(await nextMail());
    await forgot("reset-owner@example.com");
    const second = tokenFrom(await nextMail());

    expect((await request(app).post("/api/auth/reset-password").send({ token: first, password: "new-password-3" })).status).toBe(400);
    expect((await request(app).post("/api/auth/reset-password").send({ token: second, password: "new-password-3" })).status).toBe(200);
  });

  it("an expired link is refused", async () => {
    await forgot("reset-owner@example.com");
    const token = tokenFrom(await nextMail());
    await prisma.passwordResetToken.updateMany({ where: { usedAt: null }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await request(app).post("/api/auth/reset-password").send({ token, password: "new-password-4" })).status).toBe(400);
  });

  it("two requests racing with one link: only one wins", async () => {
    await forgot("reset-owner@example.com");
    const token = tokenFrom(await nextMail());
    const results = await Promise.all([
      request(app).post("/api/auth/reset-password").send({ token, password: "racer-one-pw" }),
      request(app).post("/api/auth/reset-password").send({ token, password: "racer-two-pw" }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    const winner = results[0].status === 200 ? "racer-one-pw" : "racer-two-pw";
    const loser = winner === "racer-one-pw" ? "racer-two-pw" : "racer-one-pw";
    expect((await login("reset-owner@example.com", winner)).status).toBe(200);
    expect((await login("reset-owner@example.com", loser)).status).toBe(401);
  });

  it("gives the same answer for an unknown email, and sends nothing", async () => {
    const res = await forgot("nobody-here@example.com");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    await new Promise((r) => setTimeout(r, 300));
    expect(outbox).toEqual([]);
  });

  it("rejects a short new password and a made-up token", async () => {
    await forgot("reset-owner@example.com");
    const token = tokenFrom(await nextMail());
    expect((await request(app).post("/api/auth/reset-password").send({ token, password: "short" })).status).toBe(400);
    expect((await request(app).post("/api/auth/reset-password").send({ token: "x".repeat(64), password: "long-enough-pw" })).status).toBe(400);
  });

  it("limits emails per address quietly, and requests per IP with a 429", async () => {
    for (let i = 0; i < 5; i++) expect((await forgot("reset-owner@example.com")).status).toBe(200);
    await new Promise((r) => setTimeout(r, 300));
    expect(outbox.length).toBe(3);

    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await forgot(`probe${i}@example.com`, "203.0.113.9")).status);
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
