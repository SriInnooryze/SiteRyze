import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { PROXY_KEY_HEADER, requireProxyKey } from "../src/middleware/proxyKey";

const SECRET = "s".repeat(40);

function appWith(secret: string | undefined) {
  const app = express();
  app.use(requireProxyKey(secret));
  app.get("/api/thing", (_req, res) => res.json({ ok: true }));
  return app;
}

describe("website-only access (PROXY_SECRET)", () => {
  it("lets requests with the right key through", async () => {
    const res = await request(appWith(SECRET)).get("/api/thing").set(PROXY_KEY_HEADER, SECRET);
    expect(res.status).toBe(200);
  });

  it("refuses direct requests, wrong keys and keys of another length", async () => {
    for (const key of [undefined, "wrong", "s".repeat(39), "t".repeat(40)]) {
      const req = request(appWith(SECRET)).get("/api/thing");
      const res = await (key ? req.set(PROXY_KEY_HEADER, key) : req);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("DIRECT_ACCESS");
    }
  });

  it("does nothing when no secret is set (laptop and tests)", async () => {
    const res = await request(appWith(undefined)).get("/api/thing");
    expect(res.status).toBe(200);
  });
});
