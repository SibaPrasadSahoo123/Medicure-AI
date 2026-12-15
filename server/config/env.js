import dotenv from "dotenv";

dotenv.config();

const env = process.env;

function required(key, fallback = "") {
  const v = env[key];
  if (v === undefined || v === "") {
    if (fallback !== undefined && fallback !== "") return fallback;
    if (env.NODE_ENV === "production") {
      throw new Error(`Missing required env var: ${key}`);
    }
  }
  return v ?? fallback;
}

export const config = {
  env: env.NODE_ENV || "development",
  isProd: env.NODE_ENV === "production",
  port: Number(env.PORT) || 5000,
  clientUrl: env.CLIENT_URL || "http://localhost:5173",

  mongoUri: env.MONGODB_URI || "mongodb://127.0.0.1:27017/medicure_ai",

  jwt: {
    accessSecret: required("JWT_ACCESS_SECRET", "dev-access-secret-change-me"),
    refreshSecret: required("JWT_REFRESH_SECRET", "dev-refresh-secret-change-me"),
    accessExpiresIn: env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN || "7d",
  },

  ai: {
    provider: env.AI_PROVIDER || "mock",

    // OpenAI
    openaiApiKey: env.OPENAI_API_KEY || "",

    // Google Gemini
    geminiApiKey: env.GEMINI_API_KEY || "",

    // Shared behaviour
    maxTextChars: Number(env.AI_MAX_TEXT_CHARS) || 8000,
    sttLanguages: (env.AI_STT_LANGUAGES || "en-IN,hi-IN,or-IN,te-IN").split(",").map((s) => s.trim()),
  },

  firebase: {
    projectId:   env.FIREBASE_PROJECT_ID   || "",
    clientEmail: env.FIREBASE_CLIENT_EMAIL || "",
    privateKey:  (env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
    apiKey:      env.FIREBASE_API_KEY      || "",
  },
};

export function __setConfig(partial) {
  Object.assign(config, partial);
}
