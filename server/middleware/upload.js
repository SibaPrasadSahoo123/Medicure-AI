import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import { ApiError } from "../utils/ApiError.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.join(__dirname, "..", "uploads");

// Ensure the upload directory exists.
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

/**
 * Map the browser-reported audio mimetype to a safe file extension that
 * speech-to-text providers recognise:
 *   audio/webm;codecs=opus → .webm
 *   audio/mp4;codecs=…     → .m4a
 *   audio/ogg;codecs=opus  → .ogg
 */
const AUDIO_EXT = {
  "audio/webm": ".webm",
  "audio/mp4":  ".m4a",
  "audio/mpeg": ".mp3",
  "audio/mp3":  ".mp3",
  "audio/wav":  ".wav",
  "audio/x-wav": ".wav",
  "audio/wave": ".wav",
  "audio/ogg":  ".ogg",
  "audio/m4a": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/aac":  ".m4a",
};

function audioExtensionFor(mimetype) {
  const base = (mimetype || "").split(";")[0].trim().toLowerCase();
  return AUDIO_EXT[base] ?? ".webm";
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;

    // Audio: derive the extension from the mimetype (never trust the client
    // filename — a Safari recording arrives as audio/mp4 while the original
    // File name may still say ".webm", which breaks provider sniffing).
    if (file.mimetype?.startsWith("audio/")) {
      return cb(null, `audio-${unique}${audioExtensionFor(file.mimetype)}`);
    }

    // Images / PDFs: keep the client extension when it exists, else fall back.
    const ext = path.extname(file.originalname || "").toLowerCase();
    cb(null, `doc-${unique}${ext || ".bin"}`);
  },
});

const ALLOWED_DOC_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "application/pdf",
]);

const fileFilter = (_req, file, cb) => {
  const base = (file.mimetype || "").split(";")[0].trim().toLowerCase();

  // Accept ANY audio mimetype, including codec-suffixed variants such as
  // "audio/webm;codecs=opus" produced by MediaRecorder. Whitelisting the raw
  // string (as before) rejected real recordings and broke transcription.
  if (base.startsWith("audio/")) return cb(null, true);

  if (ALLOWED_DOC_MIME.has(base)) return cb(null, true);

  cb(ApiError.badRequest(`File type not allowed: ${file.mimetype}`));
};

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB (voice notes can exceed 10MB)
});

export { UPLOAD_DIR, audioExtensionFor };
