import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import { getAiClient } from "./integrations/aiService";
import { hasProxyKey, requireProxyKey } from "./middleware/proxyKey";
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

  // Open to everyone, for the host's health check. `yourIp` is the caller's address as the
  // API sees it (open it from a phone to check TRUST_PROXY); `viaWebsite` says whether the
  // request carried the website's secret, to check PROXY_SECRET matches on both sides;
  // `aiConfigured` says AI_SERVICE_URL and AI_SERVICE_KEY were both set when the API started.
  app.get("/api/health", (req, res) => {
    res.json({ ok: true, yourIp: req.ip, viaWebsite: hasProxyKey(req, env.PROXY_SECRET), aiConfigured: Boolean(getAiClient()) });
  });
  app.use(requireProxyKey(env.PROXY_SECRET));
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
