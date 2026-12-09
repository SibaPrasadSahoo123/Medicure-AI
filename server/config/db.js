import mongoose from "mongoose";
import { config } from "./env.js";

let isConnected = false;

/**
 * Connect Mongoose to MongoDB. Returns the mongoose connection.
 * `uri` overrides config (used by tests with mongodb-memory-server).
 */
export async function connectDB(uri = config.mongoUri) {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set("strictQuery", true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
  });

  isConnected = true;

  if (!config.isProd) {
    console.log(`[db] connected to ${uri}`);
  }

  return mongoose.connection;
}

/**
 * Disconnect — used between test files to release the in-memory server.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
}

/**
 * Clear all collections — used between tests for isolation.
 */
export async function clearDB() {
  const collections = Object.keys(mongoose.connection.collections);
  await Promise.all(
    collections.map((name) => mongoose.connection.collections[name].deleteMany({}))
  );
}

export { mongoose };
