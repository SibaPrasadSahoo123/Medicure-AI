import http from "http";
import { config } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { initSocket } from "./config/socket.js";
import createApp from "./app.js";

async function start() {
  try {
    await connectDB();
  } catch (err) {
    console.error("[startup] MongoDB connection failed:", err.message);
    console.error("[startup] Continuing without DB — API routes that need Mongo will error.");
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocket(httpServer);

  httpServer.listen(config.port, () => {
    console.log(`[server] Medicure AI API running on http://localhost:${config.port} (${config.env})`);
  });
}

start();
