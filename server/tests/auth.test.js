import { describe, it, expect } from "vitest";
import { api, registerUser } from "./api.js";

describe("Auth API", () => {
  it("registers a new patient and returns tokens", async () => {
    const res = await api
      .post("/api/auth/register")
      .send({ name: "Jane Doe", email: "jane@test.in", password: "Password@123", role: "patient" })
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.user.email).toBe("jane@test.in");
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
  });

  it("rejects duplicate email registration", async () => {
    await registerUser({ email: "dup@test.in", role: "patient" });
    const res = await api
      .post("/api/auth/register")
      .send({ name: "Dup", email: "dup@test.in", password: "Password@123", role: "patient" })
      .expect(409);
    expect(res.body.success).toBe(false);
  });

  it("validates registration payload", async () => {
    const res = await api
      .post("/api/auth/register")
      .send({ name: "X", email: "not-an-email", password: "123", role: "patient" })
      .expect(400);
    expect(res.body.success).toBe(false);
    expect(res.body.details).toBeTruthy();
  });

  it("logs in with correct credentials", async () => {
    await registerUser({ email: "login@test.in", password: "Password@123", role: "patient" });
    const res = await api
      .post("/api/auth/login")
      .send({ email: "login@test.in", password: "Password@123" })
      .expect(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.user.email).toBe("login@test.in");
  });

  it("rejects login with wrong password", async () => {
    await registerUser({ email: "wrongpw@test.in", password: "Password@123", role: "patient" });
    const res = await api
      .post("/api/auth/login")
      .send({ email: "wrongpw@test.in", password: "nope" })
      .expect(401);
    expect(res.body.success).toBe(false);
  });

  it("returns the current user via /me with a valid token", async () => {
    const u = await registerUser({ email: "me@test.in", role: "patient" });
    const res = await api.get("/api/auth/me").set(u.auth()).expect(200);
    expect(res.body.user.email).toBe("me@test.in");
  });

  it("rejects /me without a token", async () => {
    const res = await api.get("/api/auth/me").expect(401);
    expect(res.body.success).toBe(false);
  });

  it("refreshes the access token", async () => {
    const u = await registerUser({ email: "refresh@test.in", role: "patient" });
    const res = await api
      .post("/api/auth/refresh")
      .send({ refreshToken: u.refreshToken })
      .expect(200);
    expect(res.body.success).toBe(true);
    expect(res.body.accessToken).toBeTruthy();
  });
});
