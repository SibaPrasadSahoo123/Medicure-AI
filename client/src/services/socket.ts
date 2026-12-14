import { io, type Socket } from "socket.io-client";
import { TOKEN_KEYS } from "./api";

// Same-origin connection — Vite proxies /socket.io to the backend in dev.

let socket: Socket | null = null;

/**
 * Connect to the Socket.IO server authenticating with the stored JWT.
 * Returns the socket singleton; subsequent calls return the same socket
 * if it is already connected.
 */
export function connectSocket(): Socket {
  if (socket?.connected) return socket;

  const token = localStorage.getItem(TOKEN_KEYS.access) ?? "";

  socket = io({
    auth: { token },
    transports: ["websocket"],
    reconnectionAttempts: 5,
    reconnectionDelay: 2000,
  });

  socket.on("connect_error", (err) => {
    console.warn("[Socket] connection error:", err.message);
  });

  return socket;
}

/** Disconnect and clean up the singleton. */
export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function getSocket(): Socket | null {
  return socket;
}
