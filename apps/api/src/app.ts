import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import { aiRoutes } from "./modules/ai/ai.routes";
import { authRoutes } from "./modules/auth/auth.routes";
import { businessRoutes } from "./modules/business/business.routes";
import { enquiryRoutes } from "./modules/enquiries/enquiries.routes";
import { layoutRoutes } from "./modules/layouts/layouts.routes";
import { mediaRoutes } from "./modules/media/media.routes";
import { publicRoutes } from "./modules/public/public.routes";
import { siteRoutes } from "./modules/sites/sites.routes";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  // Trust the proxies in front of the API (TRUST_PROXY) so rate limits see the
  // visitor's IP from X-Forwarded-For, not the proxy's own address.
  app.set("trust proxy", env.TRUST_PROXY);
  app.use(helmet());
  app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  // `yourIp` is the caller's own address as the API sees it: after deploying, open
  // /api/health from a phone and check it shows the phone's IP, not a host's proxy.
  app.get("/api/health", (req, res) => {
    res.json({ ok: true, yourIp: req.ip });
  });
  app.use("/api/ai", aiRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/business", businessRoutes);
  app.use("/api/enquiries", enquiryRoutes);
  app.use("/api/layouts", layoutRoutes);
  app.use("/api/sites", siteRoutes);
  app.use("/api/media", mediaRoutes);
  app.use("/api/public", publicRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
  });
  app.use(errorHandler);
  return app;
}
