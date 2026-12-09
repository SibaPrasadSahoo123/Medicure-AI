import fs from "fs";
import os from "os";

const URI_FILE = `${os.tmpdir()}/medicure-ai-mongo-uri.txt`;

export function getMemoryUri() {
  if (!fs.existsSync(URI_FILE)) {
    throw new Error("Memory server URI file not found. globalSetup should have created it.");
  }
  return fs.readFileSync(URI_FILE, "utf-8").trim();
}
