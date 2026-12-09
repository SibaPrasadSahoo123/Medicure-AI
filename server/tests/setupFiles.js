import { beforeAll, beforeEach } from "vitest";
import { connectDB, clearDB } from "../config/db.js";
import { getMemoryUri } from "./helpers.js";

// Connect once (reused across files in the single fork). Clear before each test.
beforeAll(async () => {
  await connectDB(getMemoryUri());
});

beforeEach(async () => {
  await clearDB();
});
