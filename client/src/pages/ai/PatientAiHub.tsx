import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, Bot, CheckCircle2, ChevronRight, FileText, Mic, Pause, Play,
  RotateCcw, ScanText, Sparkles, Square, Trash2, Upload, X,
} from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { GeminiAnalysisCard } from "@/components/ai/GeminiAnalysisCard";
import { aiApi } from "@/services/ai";
import { apiErrorMessage } from "@/services/api";
import { cn } from "@/lib/utils";
import type { AiAnalyzeResult } from "@/types/ai";

// ─── Language options ─────────────────────────────────────────────────────────

const LANGS = [
  { code: "en-IN", label: "English", native: "English" },
  { code: "hi-IN", label: "Hindi",   native: "हिंदी" },
  { code: "or-IN", label: "Odia",    native: "ଓଡ଼ିଆ" },
  { code: "te-IN", label: "Telugu",  native: "తెలుగు" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDuration(secs: number) {
  const m = Math.floor(secs / 60).toString().padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function pickRecorderMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus", "audio/webm",
    "audio/mp4;codecs=mp4a.40.2", "audio/mp4",
    "audio/ogg;codecs=opus", "audio/ogg",
  ];
  for (const t of candidates) {
    try { if (MediaRecorder.isTypeSupported(t)) return t; } catch { /* keep trying */ }
  }
  return undefined;
}

function secureContextOk(): { ok: boolean; reason?: string } {
  if (typeof window === "undefined") return { ok: false, reason: "Unknown browser environment." };
  if (!window.isSecureContext) {
    return {
      ok: false,
      reason:
        "Microphone access requires a secure context. Open the app on http://localhost… or over HTTPS, " +
        "then try recording again.",
    };
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return { ok: false, reason: "This browser does not expose microphone APIs (navigator.mediaDevices.getUserMedia)." };
  }
  if (typeof MediaRecorder === "undefined") {
    return { ok: false, reason: "This browser does not support MediaRecorder audio capture." };
  }
  return { ok: true };
}

function normaliseForUpload(recorderMime: string) {
  const base = recorderMime.split(";")[0];
  if (base === "audio/mp4") return { type: "audio/mp4", ext: ".m4a" };
  if (base === "audio/ogg") return { type: "audio/ogg", ext: ".ogg" };
  return { type: "audio/webm", ext: ".webm" };
}

// ─── Voice recorder state machine ─────────────────────────────────────────────

type RecState =
  | "idle" | "requesting" | "recording" | "paused"
  | "stopped" | "transcribing" | "review" | "analyzing" | "error";

interface VoiceRecorderProps {
  languageLabel: string;
  sttConfigured: boolean;
  title: string;
  onAnalyzed: (result: AiAnalyzeResult) => void;
}

function VoiceRecorder({ languageLabel, sttConfigured, title, onAnalyzed }: VoiceRecorderProps) {
  const [state, setState]       = useState<RecState>("idle");
  const [secs, setSecs]         = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioSize, setAudioSize] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [micLabel, setMicLabel] = useState<string>("Microphone idle");
  const [micLevel, setMicLevel] = useState<number>(0);   // 0..1 live input level

  const [rawText, setRawText] = useState("");
  const [text, setText]       = useState("");
  const [editing, setEditing] = useState(false);
  const [voiceRecordId, setVoiceRecordId] = useState<string | null>(null); // server voice_note record

  const mediaRef  = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef  = useRef<ReturnType<typeof setInterval> | null>(null);
  const mimeRef   = useRef<string | undefined>(undefined);
  const stoppingRef = useRef(false);            // guards double stop()
  const rafRef    = useRef<number | null>(null);  // analyser animation frame
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    audioCtxRef.current?.close().catch(() => {});
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearPreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
  };

  /** Tear down the live-input side (analyser + tracks) without touching recorded data. */
  const teardownLiveInput = () => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    analyserRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    mediaRef.current = null;
    setMicLevel(0);
  };

  const resetAll = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    stoppingRef.current = false;
    teardownLiveInput();
    chunksRef.current = [];
    clearPreview();
    setAudioBlob(null); setAudioSize(0); setSecs(0);
    setRawText(""); setText(""); setEditing(false);
    setVoiceRecordId(null);
    setErrorMsg(null);
    setState("idle");
    setMicLabel("Microphone idle");
  };

  const fail = (msg: string) => {
    teardownLiveInput();
    if (timerRef.current) clearInterval(timerRef.current);
    setErrorMsg(msg);
    setState("error");
    setMicLabel("Microphone stopped");
  };

  /** Live mic level meter — proves the selected device is actually capturing sound. */
  const startLevelMeter = (stream: MediaStream) => {
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      analyserRef.current = analyser;
      const buf = new Uint8Array(analyser.frequencyBinCount);
      let silentMs = 0;
      const tick = () => {
        const a = analyserRef.current;
        if (!a) return;
        a.getByteTimeDomainData(buf);
        let peak = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = Math.abs(buf[i] - 128) / 128;
          if (v > peak) peak = v;
        }
        setMicLevel(peak);
        silentMs = peak < 0.02 ? silentMs + 100 : 0;
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch { /* meter is best-effort diagnostics */ }
  };

  const startRecording = async () => {
    if (state === "recording" || state === "paused" || state === "requesting") return; // one stream only
    setErrorMsg(null);

    const ctxCheck = secureContextOk();
    if (!ctxCheck.ok) { fail(ctxCheck.reason!); return; }
    const mime = pickRecorderMime();
    if (!mime) {
      fail("This browser cannot record audio in a supported format. Please use the latest Chrome, Edge or Firefox, or type your symptoms instead.");
      return;
    }

    setState("requesting");
    setMicLabel("Requesting microphone permission…");

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (e: unknown) {
      const name = (e as { name?: string })?.name;
      if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        fail("No microphone was found on this device. Connect or enable a microphone, then retry.");
      } else if (name === "NotReadableError" || name === "TrackStartError") {
        fail("Your microphone is busy or blocked by another application (or OS privacy settings). Close it and retry.");
      } else if (name === "OverconstrainedError") {
        fail("The selected microphone does not support the required audio settings. Retry with a different device.");
      } else {
        fail("Microphone permission was denied. Allow microphone access for this site in your browser settings, then press Retry.");
      }
      return;
    }

    streamRef.current = stream;
    chunksRef.current = [];
    stoppingRef.current = false;
    mimeRef.current = mime;
    setMicLabel("Microphone connected");

    // Live level meter — verifies audio is actually flowing from the device.
    startLevelMeter(stream);

    let mr: MediaRecorder;
    try {
      mr = new MediaRecorder(stream, { mimeType: mime });
    } catch {
      teardownLiveInput();
      fail(`This browser refused to start the recorder with ${mime}. Please retry or type your symptoms instead.`);
      return;
    }

    mr.ondataavailable = (e) => {
      // Collect ONLY real data; ignore the empty-final-chunk some engines emit.
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };

    mr.onstop = () => {
      // Build the Blob only here — after every dataavailable event has fired.
      teardownLiveInput();
      if (timerRef.current) clearInterval(timerRef.current);

      const parts = chunksRef.current;
      const blob = new Blob(parts, { type: (mimeRef.current ?? "audio/webm").split(";")[0] });

      const tooSmall = blob.size < 500;
      if (parts.length === 0 || tooSmall) {
        setAudioBlob(null);
        fail(
          parts.length === 0
            ? "No audio data reached the recorder (0 chunks). This can happen when the microphone " +
              "device is muted at the OS level or the tab lost focus. Check the mic level indicator " +
              "while recording, then retry — or type your symptoms instead."
            : `The recording was almost empty (${blob.size} bytes). Speak continuously while the red " +
              "timer runs, keep the microphone level above zero, then press Stop.`
        );
        return;
      }

      setAudioBlob(blob);
      setAudioSize(blob.size);
      clearPreview();
      setPreviewUrl(URL.createObjectURL(blob)); // kept until submitted or replaced
      setMicLabel("Recording saved — ready to play back");
      setState("stopped");
    };

    mr.onerror = () => fail("The recorder failed while capturing audio. Please record again.");

    mediaRef.current = mr;
    try {
      // NO timeslice: with start() (no argument) the browser emits the complete
      // audio in the final dataavailable right before stop — this removes the
      // chunk/teardown race that produced empty recordings.
      mr.start();
    } catch {
      teardownLiveInput();
      fail("The recorder could not be started. Please retry.");
      return;
    }
    setSecs(0);
    setState("recording");
    setMicLabel("Recording from microphone");
    timerRef.current = setInterval(() => setSecs(s => s + 1), 1000);
  };

  const stopRecording = () => {
    const mr = mediaRef.current;
    if (!mr || stoppingRef.current) return;
    if (mr.state !== "recording" && mr.state !== "paused") return; // already stopped elsewhere
    stoppingRef.current = true;
    // Defer stop() to the next tick so the UI "Stopping…" state renders first.
    setTimeout(() => { try { mr.stop(); } catch { /* onstop already fired */ } }, 0);
    setState("stopped"); // provisional — replaced/confirmed by the onstop handler
  };

  const pauseRecording = () => {
    try {
      mediaRef.current?.pause();
      if (timerRef.current) clearInterval(timerRef.current);
      setState("paused");
      setMicLabel("Recording paused");
    } catch { /* unsupported */ }
  };

  const resumeRecording = () => {
    try {
      mediaRef.current?.resume();
      timerRef.current = setInterval(() => setSecs(s => s + 1), 1000);
      setState("recording");
      setMicLabel("Recording from microphone");
    } catch { /* unsupported */ }
  };

  const transcribe = async () => {
    if (!audioBlob) return;
    setState("transcribing");
    try {
      const { type, ext } = normaliseForUpload(audioBlob.type || mimeRef.current || "");
      const file = new File([audioBlob], `recording-${Date.now()}${ext}`, { type });
      const res = await aiApi.uploadAudio(file, languageLabel, title || "Voice symptom note");
      if (!res.transcribedText?.trim()) {
        fail("No speech was detected in the recording. Please record again and speak clearly.");
        return;
      }
      setRawText(res.transcribedText);
      setText(res.transcribedText);
      setEditing(true);
      setVoiceRecordId(res.record?._id ?? null); // link analysis to this voice record later
      setState("review");
      toast.success("Recording transcribed — review and correct your symptoms below.");
    } catch (e) {
      fail(apiErrorMessage(e,
        "Transcription failed. You can retry, or switch to the “Type symptoms” tab and enter your symptoms manually."));
    }
  };

  const confirmAndAnalyse = async () => {
    if (!text.trim()) return;
    setState("analyzing");
    try {
      const result = await aiApi.analyzeSymptoms({
        symptoms: text,
        language: languageLabel,
        title: title || undefined,
        ...(voiceRecordId ? { sourceRecordId: voiceRecordId } : {}),
      });
      onAnalyzed(result);
      toast.success("Gemini analysis complete — review the structured summary.");
      resetAll();
    } catch (e) {
      setErrorMsg(apiErrorMessage(e,
        "Gemini analysis failed. Your transcript is preserved — press Retry analysis."));
      setState("review");
    }
  };

  if (!sttConfigured) {
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <div className="rounded-2xl bg-amber-100 p-4 text-amber-700"><Mic className="h-7 w-7" /></div>
        <div>
          <p className="text-sm font-semibold text-amber-800">Voice transcription is not configured on this server</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
            Recording is disabled so you are never shown an invented transcription. Ask the administrator to
            configure a speech-to-text provider, then return here. Meanwhile you can type your symptoms or upload a document.
          </p>
        </div>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <div className="rounded-2xl bg-red-100 p-4 text-red-600"><X className="h-7 w-7" /></div>
        <p className="max-w-md text-sm text-foreground">{errorMsg}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" onClick={resetAll} className="gap-2">
            <RotateCcw className="h-4 w-4" /> Retry recording
          </Button>
          <Button asChild variant="ghost" className="gap-2">
            <Link to="/app/patient/ai-upload?tab=text">Type symptoms instead</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (state === "requesting" || state === "transcribing" || state === "analyzing") {
    const label =
      state === "requesting" ? "Requesting microphone permission…" :
      state === "transcribing" ? "Converting your voice into text…" :
                                 "Gemini is analyzing your symptoms…";
    return (
      <div className="flex flex-col items-center gap-4 py-10">
        <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-secondary/10">
          <Bot className="h-8 w-8 text-secondary" />
          <div className="absolute inset-0 animate-ping rounded-full bg-secondary/20" />
        </div>
        <p className="text-sm font-semibold">{label}</p>
      </div>
    );
  }

  if (state === "recording" || state === "paused") {
    const paused = state === "paused";
    return (
      <div className="space-y-5">
        <div className="flex flex-col items-center gap-5 py-4">
          <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-red-100 ring-4 ring-red-200 ring-offset-2">
            {!paused && <div className="absolute inset-0 animate-ping rounded-full bg-red-200/60" />}
            <Mic className={cn("relative h-9 w-9", paused ? "text-amber-600" : "text-red-600")} />
          </div>
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-2">
              <span className={cn("h-2 w-2 animate-pulse rounded-full", paused ? "bg-amber-500" : "bg-red-500")} />
              <span className={cn("text-sm font-semibold", paused ? "text-amber-600" : "text-red-600")}>
                {paused ? "Paused" : "Recording your symptoms…"}
              </span>
              <span className="font-mono text-sm font-bold">{formatDuration(secs)}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {paused ? "Press Resume to continue speaking" : "Speak clearly — press Stop when finished"}
            </p>
            {/* Live microphone level — reflects actual input signal strength */}
            <div className="mt-2 w-64">
              <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                <span>Mic input</span>
                <span>{micLabel}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full transition-[width] duration-100",
                    micLevel > 0.02 ? "bg-emerald-500" : "bg-red-400")}
                  style={{ width: `${Math.min(100, Math.round(micLevel * 220))}%` }}
                />
              </div>
              {micLevel <= 0.02 && !paused && (
                <p className="mt-1 text-[11px] text-red-500">
                  No signal detected — check that the right microphone is selected and unmuted.
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button variant="outline" onClick={paused ? resumeRecording : pauseRecording} className="gap-2">
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              {paused ? "Resume" : "Pause"}
            </Button>
            <Button variant="destructive" onClick={stopRecording} className="gap-2">
              <Square className="h-4 w-4" /> Stop Recording
            </Button>
            <Button variant="ghost" onClick={resetAll} className="gap-2 text-muted-foreground">
              <Trash2 className="h-4 w-4" /> Cancel
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (state === "stopped" && audioBlob) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-secondary/30 bg-secondary/5 px-4 py-3">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-secondary" />
          <div className="flex-1">
            <p className="text-sm font-semibold">Recording complete — audio saved in your browser</p>
            <p className="text-xs text-muted-foreground">
              Duration {formatDuration(secs)} · {(audioSize / 1024).toFixed(1)} KB · {audioBlob.type || "audio"}
            </p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {micLabel} — listen to your recording below before converting it to text. You can replay it as many
          times as you like; nothing is sent anywhere until you press “Transcribe my voice”.
        </p>
        {previewUrl && <audio controls className="w-full" src={previewUrl} preload="metadata">Your browser does not support audio playback.</audio>}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={resetAll} className="flex-1 gap-2">
            <RotateCcw className="h-4 w-4" /> Delete &amp; record again
          </Button>
          <Button onClick={transcribe} className="flex-1 gap-2">
            <Sparkles className="h-4 w-4" /> Convert Voice to Text
          </Button>
        </div>
      </div>
    );
  }

  if (state === "review") {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
          <p className="text-sm font-semibold">Your Transcribed Symptoms</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Correct any wrong words, add missing symptoms or remove anything you did not say. Nothing is
            sent for AI analysis until you press “Confirm and Analyse”.
          </p>
        </div>
        {editing ? (
          <div className="space-y-1.5">
            <Label htmlFor="transcript-edit">Editable transcription</Label>
            <textarea
              id="transcript-edit"
              className="w-full resize-none rounded-xl border border-input bg-background p-4 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring"
              rows={7}
              value={text}
              onChange={e => setText(e.target.value)}
            />
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">{text.trim().length} characters</p>
              <button type="button" className="text-xs font-medium text-primary hover:underline"
                onClick={() => setText(rawText)}>Reset to original transcription</button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm leading-relaxed whitespace-pre-line">{text}</div>
        )}
        {previewUrl && <audio controls className="w-full" src={previewUrl}>Your browser does not support audio playback.</audio>}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setEditing(e => !e)} className="gap-2">
            {editing ? <CheckCircle2 className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
            {editing ? "Done editing" : "Edit Symptoms"}
          </Button>
          <Button variant="ghost" onClick={resetAll} className="gap-2 text-destructive">
            <Trash2 className="h-4 w-4" /> Discard &amp; record again
          </Button>
          <Button onClick={confirmAndAnalyse} disabled={!text.trim()} className="ml-auto gap-2">
            <Sparkles className="h-4 w-4" /> Confirm and Analyse
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 py-6">
      <button
        onClick={startRecording}
        className="relative flex h-24 w-24 items-center justify-center rounded-full bg-primary/10 ring-4 ring-primary/20 ring-offset-2 transition-all hover:scale-105 hover:bg-primary/20 hover:ring-primary/40 focus:outline-none"
      >
        <Mic className="h-9 w-9 text-primary" />
      </button>
      <div className="text-center">
        <p className="text-sm font-semibold">Click to start recording</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Speak in your chosen language. You will see the transcription and can edit it before Gemini analysis runs.
        </p>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

type Mode = "text" | "ocr" | "audio";

export default function PatientAiHub() {
  const [language, setLanguage] = useState("en-IN");
  const [mode, setMode]         = useState<Mode>("text");

  const [text, setText]         = useState("");
  const [file, setFile]         = useState<File | null>(null);
  const [ocrText, setOcrText]   = useState("");   // extracted report text awaiting confirmation
  const [ocrRecordId, setOcrRecordId] = useState<string | null>(null);
  const [title, setTitle]       = useState("");

  const [loading, setLoading]   = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [result, setResult]     = useState<AiAnalyzeResult | null>(null);

  const [sttConfigured, setSttConfigured]         = useState<boolean | null>(null);
  const [geminiConfigured, setGeminiConfigured]   = useState<boolean | null>(null);
  const [geminiModel, setGeminiModel]             = useState<string>("");

  const fileRef    = useRef<HTMLInputElement>(null);
  const lastAction = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    aiApi.languages()
      .then(d => {
        setSttConfigured(Boolean(d.sttConfigured));
        setGeminiConfigured(Boolean(d.geminiConfigured));
        setGeminiModel(d.geminiModel ?? "");
      })
      .catch(() => { setSttConfigured(false); setGeminiConfigured(false); });
  }, []);

  const selectedLang = LANGS.find(l => l.code === language) ?? LANGS[0];
  const languageLabel = selectedLang.label;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    setOcrText(""); setOcrRecordId(null);
    if (f) setTitle(t => t || f.name.replace(/\.[^.]+$/, ""));
  };

  const removeFile = () => {
    setFile(null); setOcrText(""); setOcrRecordId(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  /** Run a Gemini analysis attempt with duplicate-submit prevention + retry. */
  const runAnalysis = async (symptoms: string) => {
    if (!symptoms.trim()) {
      toast.error("Please describe your symptoms before analysing.");
      return;
    }
    if (geminiConfigured === false) {
      toast.error(
        "Gemini is not configured on this server. Set GEMINI_API_KEY in server/.env and restart."
      );
      return;
    }
    setLoading(true);
    setAnalysisError(null);
    setResult(null);
    const attempt = async () => {
      const r = await aiApi.analyzeSymptoms({
        symptoms,
        language: languageLabel,
        title: title || undefined,
      });
      setResult(r);
      toast.success(
        r.deduplicated
          ? "Existing Gemini summary returned — identical confirmed symptoms were not duplicated."
          : "Gemini analysis complete — review the structured summary."
      );
    };
    lastAction.current = attempt;
    try { await attempt(); }
    catch (e) {
      const msg = apiErrorMessage(e, "Gemini analysis failed. Press Retry.");
      setAnalysisError(msg);
      toast.error(msg);
    } finally { setLoading(false); }
  };

  const retry = async () => {
    if (!lastAction.current) return;
    setLoading(true); setAnalysisError(null);
    try { await lastAction.current(); }
    catch (e) { setAnalysisError(apiErrorMessage(e, "Gemini analysis failed again. Press Retry.")); }
    finally { setLoading(false); }
  };

  /** OCR: upload → extraction shown for patient confirmation → Gemini analysis. */
  const extractDocument = async () => {
    if (!file) return;
    setLoading(true); setAnalysisError(null);
    try {
      const res = await aiApi.uploadOcr(file, languageLabel, title || undefined);
      setOcrRecordId(res.record._id);
      setOcrText(res.extractedText ?? "");
      toast.success("Document text extracted — review and confirm before analysis.");
    } catch (e) {
      setAnalysisError(apiErrorMessage(e, "Document processing failed. Press Retry."));
    } finally { setLoading(false); }
  };

  return (
    <div className="space-y-0">
      {/* Hero */}
      <div className="mb-8 overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary/80 p-8 text-white shadow-lg">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-white/15 p-2"><Bot className="h-5 w-5 text-white" /></div>
              <span className="text-xs font-semibold uppercase tracking-widest text-white/70">AI Health Assistant · Gemini</span>
            </div>
            <h1 className="text-2xl font-bold leading-tight sm:text-3xl">Symptom analysis with Google Gemini</h1>
            <p className="max-w-xl text-sm text-white/75">
              Type symptoms, upload a report, or record your voice — in English, Hindi, Odia or Telugu.
              Gemini returns a structured summary you confirm, then a{" "}
              <span className="text-secondary font-semibold">doctor reviews and approves</span>.
            </p>
          </div>
          <div className="hidden lg:grid lg:grid-cols-2 lg:gap-3 lg:w-56">
            {[
              { n: "1", t: "You confirm" }, { n: "2", t: "Gemini drafts" },
              { n: "3", t: "Doctor reviews" }, { n: "4", t: "Approved record" },
            ].map(s => (
              <div key={s.n} className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-medium">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-secondary text-white text-[10px] font-bold">{s.n}</span>
                {s.t}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">

          {/* Gemini configuration banner */}
          {geminiConfigured === false && (
            <Card className="border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/40 dark:bg-amber-950/10">
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                Gemini is not configured on this server
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Symptom analysis is disabled rather than faked. Ask the administrator to set{" "}
                <code className="rounded bg-muted px-1">GEMINI_API_KEY</code> (and optionally{" "}
                <code className="rounded bg-muted px-1">GEMINI_MODEL</code>) in{" "}
                <code className="rounded bg-muted px-1">server/.env</code>, then restart the backend.
                The key stays server-side — it is never exposed to this page.
              </p>
            </Card>
          )}

          {/* Mode selector */}
          <div className="grid grid-cols-3 gap-3">
            {([
              { id: "text"  as Mode, icon: FileText, label: "Type symptoms", sub: "Describe in text" },
              { id: "ocr"   as Mode, icon: ScanText, label: "Upload report",   sub: "PDF / image extraction" },
              { id: "audio" as Mode, icon: Mic,      label: "Record voice",   sub: "Speak in your language" },
            ] as const).map(({ id, icon: Icon, label, sub }) => (
              <button
                key={id}
                onClick={() => { setMode(id); setFile(null); setOcrText(""); setOcrRecordId(null); setResult(null); setAnalysisError(null); }}
                className={cn(
                  "relative flex flex-col items-start gap-1.5 rounded-2xl border p-4 text-left transition-all",
                  mode === id
                    ? "border-primary bg-primary text-white shadow-lg shadow-primary/20"
                    : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-primary/5"
                )}
              >
                <div className={cn("rounded-xl p-2", mode === id ? "bg-white/20" : "bg-primary/10 text-primary")}>
                  <Icon className={cn("h-5 w-5", mode === id && "text-white")} />
                </div>
                <div>
                  <p className={cn("text-sm font-semibold", mode === id ? "text-white" : "text-foreground")}>{label}</p>
                  <p className={cn("text-xs", mode === id ? "text-white/70" : "text-muted-foreground")}>{sub}</p>
                </div>
                {mode === id && (
                  <div className="absolute right-3 top-3 rounded-full bg-white/20 p-0.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                  </div>
                )}
              </button>
            ))}
          </div>

          {/* Language + title */}
          <Card className="p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Language</Label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LANGS.map(l => (
                      <SelectItem key={l.code} value={l.code}>
                        <span className="font-medium">{l.label}</span>
                        <span className="ml-2 text-muted-foreground">{l.native}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="title" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Title (optional)</Label>
                <Input id="title" placeholder="e.g. Fever and headache — today" value={title}
                  onChange={e => setTitle(e.target.value)} className="h-11" />
              </div>
            </div>
          </Card>

          {/* Input panel */}
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-border bg-muted/40 px-5 py-3">
              <div className="flex items-center gap-2">
                {mode === "text"  && <FileText className="h-4 w-4 text-primary" />}
                {mode === "ocr"   && <ScanText  className="h-4 w-4 text-primary" />}
                {mode === "audio" && <Mic       className="h-4 w-4 text-primary" />}
                <span className="text-sm font-semibold">
                  {mode === "text" ? "Symptom Notes" : mode === "ocr" ? "Report Upload" : "Voice Recording"}
                </span>
              </div>
              <Badge variant="secondary" className="text-xs">{selectedLang.label} · {selectedLang.native}</Badge>
            </div>

            <div className="p-5">
              {/* TEXT */}
              {mode === "text" && (
                <div className="space-y-3">
                  <textarea
                    className="w-full resize-none rounded-xl border border-input bg-background p-4 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring"
                    rows={9}
                    placeholder={
                      language === "hi-IN" ? "अपने लक्षण लिखें — बुखार, सिरदर्द, कमज़ोरी…"
                      : language === "or-IN" ? "ଆପଣଙ୍କ ଲକ୍ଷଣ ଲେଖନ୍ତୁ — ଜ୍ୱର, ମୁଣ୍ଡବିନ୍ଧା…"
                      : language === "te-IN" ? "మీ లక్షణాలను రాయండి — జ్వరం, తలనొప్పి…"
                      : "Describe your symptoms — e.g. I have fever, headache and weakness for two days."
                    }
                    value={text}
                    onChange={e => setText(e.target.value)}
                    autoFocus
                  />
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      Write in {selectedLang.label} — Gemini responds in the same language.
                    </p>
                    <span className={`text-xs font-mono ${text.length > 7500 ? "text-destructive" : "text-muted-foreground"}`}>
                      {text.length}/8000
                    </span>
                  </div>
                  <Button
                    className="w-full h-11 text-sm font-semibold"
                    disabled={loading || !text.trim()}
                    onClick={() => runAnalysis(text)}
                  >
                    {loading ? (
                      <>
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Analyzing symptoms…
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Confirm &amp; Analyse with Gemini
                      </>
                    )}
                  </Button>
                </div>
              )}

              {/* OCR */}
              {mode === "ocr" && (
                <div className="space-y-4">
                  <div
                    className="flex cursor-pointer flex-col items-center gap-4 rounded-xl border-2 border-dashed border-border bg-muted/20 px-6 py-10 text-center transition-colors hover:border-primary/50 hover:bg-primary/5"
                    onClick={() => fileRef.current?.click()}
                  >
                    <div className="rounded-2xl bg-primary/10 p-4 text-primary"><Upload className="h-7 w-7" /></div>
                    <div>
                      <p className="text-sm font-semibold">Click to upload a document</p>
                      <p className="mt-1 text-xs text-muted-foreground">Lab reports, prescriptions — PNG, JPG, PDF · Max 10MB</p>
                    </div>
                    <input ref={fileRef} type="file" className="hidden" accept="image/*,.pdf" onChange={handleFile} />
                  </div>

                  {file && (
                    <div className="flex items-center justify-between rounded-xl border border-secondary/30 bg-secondary/5 px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-secondary/20 p-2 text-secondary"><ScanText className="h-4 w-4" /></div>
                        <div>
                          <p className="text-sm font-semibold">{file.name}</p>
                          <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
                        </div>
                      </div>
                      <button onClick={removeFile} className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}

                  {ocrText && (
                    <div className="space-y-2">
                      <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
                        <p className="text-sm font-semibold">Extracted Report Text — review and confirm</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Correct extraction errors and add any symptoms you experienced before sending for Gemini analysis.
                        </p>
                      </div>
                      <textarea
                        className="w-full resize-none rounded-xl border border-input bg-muted/30 p-4 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring"
                        rows={7}
                        value={ocrText}
                        onChange={e => setOcrText(e.target.value)}
                        disabled={loading}
                      />
                    </div>
                  )}

                  {ocrRecordId ? (
                    <Button
                      className="w-full h-11 text-sm"
                      disabled={loading || geminiConfigured === false || !ocrText.trim()}
                      onClick={() => runAnalysis(ocrText)}
                    >
                      {loading ? (
                        <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Analyzing symptoms…</>
                      ) : (
                        <><Sparkles className="h-4 w-4" /> Confirm &amp; Analyse with Gemini</>
                      )}
                    </Button>
                  ) : (
                    <Button className="w-full h-11 text-sm" disabled={loading || !file} onClick={extractDocument}>
                      {loading ? (
                        <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Extracting text…</>
                      ) : (
                        <><ScanText className="h-4 w-4" /> Extract document text</>
                      )}
                    </Button>
                  )}
                </div>
              )}

              {/* VOICE */}
              {mode === "audio" && (
                <VoiceRecorder
                  languageLabel={languageLabel}
                  sttConfigured={sttConfigured !== false}
                  title={title}
                  onAnalyzed={setResult}
                />
              )}
            </div>
          </Card>

          {/* Retry card */}
          {analysisError && (
            <Card className="flex flex-col items-center gap-3 border-red-200 bg-red-50/60 p-5 text-center dark:border-red-900/40 dark:bg-red-950/10">
              <X className="h-6 w-6 text-destructive" />
              <p className="max-w-md text-sm text-foreground">{analysisError}</p>
              <Button variant="outline" onClick={retry} disabled={loading} className="gap-2">
                <RotateCcw className="h-4 w-4" /> Retry analysis
              </Button>
            </Card>
          )}

          {/* Gemini result */}
          {result?.analysis && (
            <>
              <GeminiAnalysisCard
                analysis={result.analysis}
                modelName={result.record?.metadata?.geminiModel ?? geminiModel}
                reviewStatus={result.record?.metadata?.reviewStatus}
              />
              <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold">Saved for doctor review</p>
                  <p className="text-xs text-muted-foreground">
                    This structured summary is stored with status pending_review and queued for your authorised doctor.
                  </p>
                </div>
                <Button asChild size="sm" className="shrink-0">
                  <Link to={`/app/patient/ai-review/${result.record._id}`}>
                    View review status <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="bg-primary/5 border-b border-border px-5 py-4">
              <p className="text-sm font-semibold">Safety guarantee</p>
            </div>
            <ul className="space-y-2 px-5 py-4 text-xs text-muted-foreground">
              {[
                "Gemini analyses only your confirmed symptoms",
                "No invented history, findings or test results",
                "No diagnoses and no prescriptions",
                "Urgency is a triage aid, not a diagnosis",
                "A qualified doctor must approve the record",
              ].map(item => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" />
                  {item}
                </li>
              ))}
            </ul>
          </Card>

          <Button asChild variant="outline" className="w-full justify-between">
            <Link to="/app/patient/ai-summary">
              <span className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-secondary" />
                View all my summaries
              </span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
