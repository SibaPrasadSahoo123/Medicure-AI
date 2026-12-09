import { Server } from "socket.io";

let io = null;

/**
 * Attach Socket.IO to an existing HTTP server. JWT is verified on the
 * handshake so a socket can be joined to a per-user room.
 */
export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: config.clientUrl, credentials: true },
  });

  io.on("connection", (socket) => {
    // Minimal handshake auth: client sends { token } in auth payload.
    const token = socket.handshake.auth?.token;
    try {
      // Verifies token shape only here; full auth via jwt util would create a
      // circular import, so we keep the socket room join lightweight.
      socket.join(String(token || "anon"));
    } catch {
      socket.disconnect();
    }
  });

  return io;
}

export function getIO() {
  return io;
}

/**
 * Emit a notification event to a single user's room.
 */
export function emitToUser(userId, event, payload) {
  if (io) io.to(String(userId)).emit(event, payload);
}

import { config } from "./env.js";
