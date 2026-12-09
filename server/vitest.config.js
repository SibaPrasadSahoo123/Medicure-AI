import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Run all test files in a single fork so they share one in-memory DB.
    pool: "forks",
    poolOptions: { forks: { singleFork: true } },
    // Share the module registry across files so Mongoose models compile once.
    isolate: false,
    globalSetup: ["./tests/globalSetup.js"],
    setupFiles: ["./tests/setupFiles.js"],
    testTimeout: 30000,
  },
});
