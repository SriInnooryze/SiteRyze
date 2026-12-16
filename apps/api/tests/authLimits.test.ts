import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { loginEmailLimiter, loginIpLimiter, signupLimiter } from "../src/modules/auth/auth.service";
import { resetLinkLimiter } from "../src/modules/auth/passwordReset";

const app = createApp();
const password = "password123";
const login = (email: string, pw: string) => request(app).post("/api/auth/login").send({ email, password: pw });
const signUp = (tag: string) =>
  request(app).post("/api/auth/register").send({ businessName: `${tag} Ltd`, businessType: "B2B", name: tag, email: `${tag}@example.com`, password });

describe("sign-in and sign-up limits", () => {
  beforeAll(async () => {
    expect((await signUp("limits-owner")).status).toBe(201);
    expect((await signUp("limits-other")).status).toBe(201);
  });

  beforeEach(() => {
    for (const l of [loginEmailLimiter, loginIpLimiter, signupLimiter, resetLinkLimiter]) l.reset();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("locks an account after 10 wrong passwords, even for the right one, but not other accounts", async () => {
    for (let i = 0; i < 10; i++) expect((await login("limits-owner@example.com", "wrong-password")).status).toBe(401);
    const locked = await login("limits-owner@example.com", password);
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe("TOO_MANY_SIGN_INS");
    // The email is matched whatever its case.
    expect((await login("LIMITS-OWNER@example.com", password)).status).toBe(429);
    expect((await login("limits-other@example.com", password)).status).toBe(200);
  });

  it("a successful sign-in clears earlier mistakes", async () => {
    for (let i = 0; i < 9; i++) await login("limits-owner@example.com", "wrong-password");
    expect((await login("limits-owner@example.com", password)).status).toBe(200);
    for (let i = 0; i < 9; i++) await login("limits-owner@example.com", "wrong-password");
    expect((await login("limits-owner@example.com", password)).status).toBe(200);
  });

  it("blocks one network trying many accounts", async () => {
    for (let i = 0; i < 50; i++) expect((await login(`nobody-${i}@example.com`, "wrong-password")).status).toBe(401);
    expect((await login("limits-other@example.com", password)).status).toBe(429);
  });

  it("limits new accounts per network", async () => {
    for (let i = 0; i < 10; i++) expect((await signUp(`limits-bulk-${i}`)).status).toBe(201);
    const res = await signUp("limits-bulk-10");
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe("TOO_MANY_SIGN_UPS");
  });

  it("limits tries at reset links", async () => {
    for (let i = 0; i < 30; i++) expect((await request(app).post("/api/auth/reset-password/check").send({ token: "x".repeat(43) })).status).toBe(200);
    expect((await request(app).post("/api/auth/reset-password/check").send({ token: "x".repeat(43) })).status).toBe(429);
  });
});
