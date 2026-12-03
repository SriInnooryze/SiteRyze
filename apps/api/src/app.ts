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
  // The Next.js server forwards requests from the same machine; trust its
  // X-Forwarded-For so rate limits see the visitor's IP, not 127.0.0.1.
  app.set("trust proxy", "loopback");
  app.use(helmet());
  app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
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
