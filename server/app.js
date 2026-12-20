import express from "express";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import path from "path";
import { fileURLToPath } from "url";

import apiRoutes from "./routes/index.js";
import { errorHandler, notFound } from "./middleware/error.js";
import { config } from "./config/env.js";
import { razorpayWebhook } from "./controllers/paymentController.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: [config.clientUrl, "http://localhost:5173", "http://localhost:5174", "http://localhost:5175"],
      credentials: true,
    })
  );

  // ── Razorpay webhook — MUST be mounted before the JSON body parser so the
  // raw request body is available for HMAC signature verification. ──────────
  app.post(
    "/api/payments/webhook",
    express.raw({ type: "application/json", limit: "1mb" }),
    razorpayWebhook
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));

  if (config.env !== "test") app.use(morgan("dev"));

  // Rate limit auth routes to slow brute-force attempts (disabled in tests,
  // where many users are registered through /api/auth/register).
  if (config.env !== "test") {
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 50,
      standardHeaders: true,
      legacyHeaders: false,
    });
    app.use("/api/auth", authLimiter);
  }

  // Serve uploaded files (protected route should be added for PHI in prod).
  app.use("/uploads", express.static(path.join(__dirname, "uploads")));

  // API
  app.use("/api", apiRoutes);

  // 404 + error handler (must be last).
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp;
