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
    // Keep-alive timeout must exceed the longest AI request (55 s Gemini + overhead).
    // Node's default is 5 s, which causes the client to see ECONNRESET on slow Gemini calls.
    httpServer.keepAliveTimeout = 90000;
    httpServer.headersTimeout    = 95000;
    console.log(`[server] Medicure AI API running on http://localhost:${config.port} (${config.env})`);
  });
}

start();
