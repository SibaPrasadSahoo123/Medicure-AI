import { MongoMemoryServer } from "mongodb-memory-server";
import fs from "fs";
import os from "os";

const URI_FILE = `${os.tmpdir()}/medicure-ai-mongo-uri.txt`;

let mongod;

export async function setup() {
  // Start a single in-memory MongoDB for the whole test run.
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  fs.writeFileSync(URI_FILE, uri, "utf-8");
  console.log(`[globalSetup] in-memory mongo at ${uri}`);
}

export async function teardown() {
  if (mongod) await mongod.stop();
  if (fs.existsSync(URI_FILE)) fs.unlinkSync(URI_FILE);
  console.log("[globalSetup] in-memory mongo stopped");
}
