import express, { type NextFunction, type Request, type Response } from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import fs from "node:fs";
import path from "node:path";
import { istDateString } from "@led/shared";
import { config } from "./config.js";
import { db } from "./db/client.js";
import { attachUser } from "./lib/auth.js";
import { csrfToken, requireCsrf } from "./lib/csrf.js";
import { HttpError } from "./lib/errors.js";
import { authRouter } from "./routes/auth.js";
import { metaRouter } from "./routes/meta.js";
import { eventsRouter } from "./routes/events.js";
import { meRouter } from "./routes/me.js";
import { savedRouter } from "./routes/saved.js";
import { bookingsRouter } from "./routes/bookings.js";
import { adminRouter } from "./routes/admin.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", config.isVercel ? 1 : "loopback");
  app.disable("x-powered-by");

  if (config.isVercel) {
    app.use((req, _res, next) => {
      if (req.url === "/" || req.url === "") {
        req.url = "/api/health";
      } else if (!req.url.startsWith("/api/") && req.url !== "/api") {
        req.url = `/api${req.url.startsWith("/") ? req.url : `/${req.url}`}`;
      }
      next();
    });
  }

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: "same-site" },
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(csrfToken);
  app.use(attachUser);
  app.use(requireCsrf);
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  app.get("/api/health", (_req, res) => {
    const row = db.$client.prepare("SELECT 1 AS ok").get() as { ok: number } | undefined;
    res.json({
      ok: row?.ok === 1,
      today: istDateString(),
      name: "AI-Based Personalised Local Events and Festival Discovery",
      mode: config.nodeEnv,
    });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/me", meRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api", metaRouter);
  app.use("/api", eventsRouter);
  app.use("/api", savedRouter);
  app.use("/api", bookingsRouter);

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: { code: "not_found", message: "No such API route." } });
  });

  // Production single-origin build: serve the compiled web app from the API
  // process. In development Vite serves the same files on 5173.
  if (fs.existsSync(config.webDistDir)) {
    app.use(express.static(config.webDistDir, { index: false, maxAge: "1h" }));
    app.get("/{*splat}", (req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      res.sendFile(path.join(config.webDistDir, "index.html"));
    });
  }

  app.use((error: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof HttpError) {
      res.status(error.status).json({
        error: { code: error.code, message: error.message, details: error.details ?? undefined },
      });
      return;
    }
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    console.error(`[api] ${req.method} ${req.originalUrl} failed: ${message}`);
    if (error instanceof Error && error.stack) console.error(error.stack);
    res.status(500).json({
      error: { code: "internal_error", message: "Something went wrong on the server. Try again." },
    });
  });

  return app;
}
