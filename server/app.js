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

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.use(helmet());
  const allowedOrigins = [config.clientUrl, "http://localhost:5173", "http://localhost:5174", "http://localhost:5175"];

  app.use(
    cors({
      // In dev, reflect any origin (127.0.0.1 / LAN IP / preview ports) so the
      // API stays reachable however the frontend is opened. Restrict in prod.
      origin: config.isProd
        ? allowedOrigins
        : (origin, cb) => cb(null, true),
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));

  if (config.env !== "test") app.use(morgan("dev"));

  // Rate limit auth routes to slow brute-force attempts.
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 50,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use("/api/auth", authLimiter);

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
