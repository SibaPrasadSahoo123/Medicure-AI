import { Server } from "socket.io";
import { config } from "./env.js";
import { verifyAccessToken } from "../utils/jwt.js";

let io = null;

/**
 * Attach Socket.IO to an existing HTTP server. Each authenticated socket
 * joins a room named by the user's MongoDB _id string so that
 * emitToUser(userId, ...) reaches exactly the right client(s).
 */
export function initSocket(httpServer) {
  io = new Server(httpServer, {
    // Reflect any origin outside production so sockets work from 127.0.0.1
    // or LAN URLs in development.
    cors: {
      origin: config.isProd ? config.clientUrl : true,
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    const token = socket.handshake.auth?.token;
    try {
      const decoded = verifyAccessToken(token);
      const userId = String(decoded.sub);
      socket.join(userId);
      socket.data.userId = userId;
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
 * Emit an event to every socket session belonging to a single user.
 */
export function emitToUser(userId, event, payload) {
  if (io) io.to(String(userId)).emit(event, payload);
}
