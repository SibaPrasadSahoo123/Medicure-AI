import { describe, it, expect } from "vitest";
import { api, registerUser } from "./api.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe("AI API (mock provider)", () => {
  it("requires authentication", async () => {
    await api.post("/api/ai/summarise").send({ text: "hello" }).expect(401);
  });

  it("returns a labelled draft summary", async () => {
    const u = await registerUser({ email: "ai-pt@test.in", role: "patient" });
    const res = await api.post("/api/ai/summarise").set(u.auth()).send({ text: "Patient reports chest pain." }).expect(200);
    expect(res.body.success).toBe(true);
    expect(res.body.summary).toContain("[AI-generated draft]");
    expect(res.body.disclaimer).toContain("not a diagnosis");
  });

  it("extracts text via OCR with a file upload", async () => {
    const u = await registerUser({ email: "ocr-pt@test.in", role: "patient" });
    const filePath = path.join(__dirname, "fixtures", "sample.png");
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, "dummy content for upload");

    const res = await api
      .post("/api/ai/upload-ocr")
      .set(u.auth())
      .attach("file", filePath)
      .expect(201);
    expect(res.body.extractedText).toContain("[MOCK OCR");
    expect(res.body.disclaimer).toBeTruthy();

    fs.rmSync(filePath, { force: true });
  });
});
