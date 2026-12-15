/**
 * Firebase ID Token Verification — two modes:
 *
 * MODE A — Firebase Admin SDK (recommended for production):
 *   Set all three in server/.env:
 *     FIREBASE_PROJECT_ID=your-project-id
 *     FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-project-id.iam.gserviceaccount.com
 *     FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
 *   Get the values from: Firebase Console → ⚙ Project Settings → Service accounts
 *   → Generate new private key → download JSON → copy the three fields.
 *
 * MODE B — Public JWKS verification (works with ONLY the project ID):
 *   Set only:
 *     FIREBASE_PROJECT_ID=your-project-id
 *   Firebase's public keys are fetched automatically. No service account needed.
 *   Slightly slower on the first call (one HTTPS round-trip), then keys are cached.
 *
 * The module picks MODE A when all three vars are set and non-placeholder,
 * otherwise it falls back to MODE B automatically.
 */

import admin from "firebase-admin";
import https from "https";
import { createPublicKey, createVerify } from "crypto";
import { config } from "../config/env.js";

// ── Helpers ─────────────────────────────────────────────────────────────────

function isPlaceholder(value) {
  if (!value) return true;
  const upper = value.toUpperCase();
  return (
    upper.startsWith("REPLACE_") ||
    upper === "YOUR-PROJECT-ID" ||
    upper.includes("REPLACE_WITH") ||
    value.trim() === ""
  );
}

function hasFullAdminCreds() {
  const { projectId, clientEmail, privateKey } = config.firebase || {};
  return (
    !isPlaceholder(projectId) &&
    !isPlaceholder(clientEmail) &&
    !isPlaceholder(privateKey) &&
    privateKey.includes("BEGIN PRIVATE KEY")
  );
}

// ── MODE A: Firebase Admin SDK ───────────────────────────────────────────────

let adminInitialised = false;

function initAdmin() {
  if (adminInitialised) return;
  const { projectId, clientEmail, privateKey } = config.firebase;
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
    });
  }
  adminInitialised = true;
  console.log("[firebaseAuth] Admin SDK initialised (MODE A — service account).");
}

async function verifyWithAdminSdk(idToken) {
  initAdmin();
  return admin.auth().verifyIdToken(idToken);
}

// ── MODE B: Public JWKS verification (no service account required) ──────────

/** Simple in-memory cache for Google's public signing keys. */
const keyCache = { keys: null, expiresAt: 0 };
const GOOGLE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const parsed = JSON.parse(data);
            // Try to read max-age from Cache-Control header
            const cc = res.headers["cache-control"] || "";
            const match = cc.match(/max-age=(\d+)/);
            const ttl = match ? parseInt(match[1], 10) * 1000 : 3_600_000; // 1 h fallback
            resolve({ data: parsed, ttl });
          } catch (e) {
            reject(e);
          }
        });
      })
      .on("error", reject);
  });
}

async function getGooglePublicKeys() {
  if (keyCache.keys && Date.now() < keyCache.expiresAt) {
    return keyCache.keys;
  }
  const { data, ttl } = await fetchJson(GOOGLE_CERTS_URL);
  keyCache.keys = data;
  keyCache.expiresAt = Date.now() + ttl;
  return data;
}

function base64urlDecode(str) {
  // base64url → base64 → Buffer
  return Buffer.from(str.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

function decodeJwtPayload(token) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Malformed JWT");
  return JSON.parse(base64urlDecode(parts[1]).toString("utf8"));
}

async function verifyWithPublicKeys(idToken) {
  const projectId =
    config.firebase?.projectId || process.env.FIREBASE_PROJECT_ID;

  if (!projectId || isPlaceholder(projectId)) {
    throw new Error(
      "FIREBASE_PROJECT_ID is not set. Add it to server/.env to enable Firebase authentication."
    );
  }

  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Malformed Firebase ID token");

  // 1. Decode header to get the key ID
  const header = JSON.parse(base64urlDecode(parts[0]).toString("utf8"));
  if (header.alg !== "RS256") throw new Error("Unexpected token algorithm: " + header.alg);

  // 2. Fetch public certs
  const certs = await getGooglePublicKeys();
  const cert = certs[header.kid];
  if (!cert) throw new Error("Unknown key ID in Firebase token header");

  // 3. Verify RS256 signature
  const signingInput = parts[0] + "." + parts[1];
  const signature = base64urlDecode(parts[2]);
  const publicKey = createPublicKey(cert);
  const verifier = createVerify("RSA-SHA256");
  verifier.update(signingInput);
  if (!verifier.verify(publicKey, signature)) {
    throw new Error("Firebase token signature verification failed");
  }

  // 4. Decode and validate claims
  const payload = decodeJwtPayload(idToken);
  const now = Math.floor(Date.now() / 1000);

  if (payload.exp < now) throw new Error("Firebase ID token has expired");
  if (payload.iat > now + 300) throw new Error("Firebase ID token issued in the future");
  if (payload.aud !== projectId)
    throw new Error(`Token audience "${payload.aud}" does not match project "${projectId}"`);
  if (payload.iss !== `https://securetoken.google.com/${projectId}`)
    throw new Error("Invalid token issuer");
  if (!payload.sub || payload.sub.length === 0) throw new Error("Token has no subject");

  // Return a decoded-token-shaped object matching the Admin SDK's output shape
  return {
    uid:        payload.sub,
    email:      payload.email || null,
    email_verified: payload.email_verified || false,
    name:       payload.name || null,
    picture:    payload.picture || null,
    sub:        payload.sub,
    aud:        payload.aud,
    iss:        payload.iss,
    iat:        payload.iat,
    exp:        payload.exp,
  };
}

// ── Public API ───────────────────────────────────────────────────────────────

let modeLogged = false;

/**
 * Verify a Firebase ID token.
 * Automatically uses MODE A (Admin SDK) when service account creds are present,
 * otherwise MODE B (public JWKS — works with project ID only).
 */
export async function verifyFirebaseToken(idToken) {
  if (hasFullAdminCreds()) {
    if (!modeLogged) {
      console.log("[firebaseAuth] Using MODE A — Firebase Admin SDK.");
      modeLogged = true;
    }
    return verifyWithAdminSdk(idToken);
  }

  if (!modeLogged) {
    console.log(
      "[firebaseAuth] Using MODE B — public key verification. " +
      "Set FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY in server/.env to switch to Admin SDK."
    );
    modeLogged = true;
  }
  return verifyWithPublicKeys(idToken);
}
