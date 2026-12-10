import fs from "node:fs";
import path from "node:path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { config } from "./config";
import { errorHandler } from "./middleware/error";
import authRoutes from "./routes/auth";
import dashboardRoutes from "./routes/dashboard";
import donorRoutes from "./routes/donors";
import requestRoutes from "./routes/requests";
import bloodBankRoutes from "./routes/bloodBanks";
import campRoutes from "./routes/camps";
import analyticsRoutes from "./routes/analytics";
import assistantRoutes from "./routes/assistant";
import notificationRoutes from "./routes/notifications";
import adminRoutes from "./routes/admin";
import locationRoutes from "./routes/location";
import donationRoutes from "./routes/donations";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: config.corsOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "LifeLink Blood Connect API" });
  });

  app.use("/api/auth", authLimiter, authRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/donors", donorRoutes);
  app.use("/api/requests", requestRoutes);
  app.use("/api/blood-banks", bloodBankRoutes);
  app.use("/api/donations", donationRoutes);
  app.use("/api/camps", campRoutes);
  app.use("/api/analytics", analyticsRoutes);
  app.use("/api/assistant", assistantRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/location", locationRoutes);

  // In production (or when SERVE_STATIC=true), serve the built Vite frontend from dist/
  const distDir = path.resolve(process.cwd(), "dist");
  if (config.serveStatic && fs.existsSync(path.join(distDir, "index.html"))) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method === "GET" && !req.path.startsWith("/api")) {
        return res.sendFile(path.join(distDir, "index.html"));
      }
      next();
    });
  }

  app.use(errorHandler);
  return app;
}
