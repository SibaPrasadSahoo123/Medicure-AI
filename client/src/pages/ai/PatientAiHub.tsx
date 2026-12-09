import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronRight,
  FileText,
  Mic,
  ScanText,
  Sparkles,
  Square,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { MismatchList } from "@/components/ai/MismatchAlert";
import { aiApi } from "@/services/ai";
import { apiErrorMessage } from "@/services/api";
import { cn } from "@/lib/utils";
import type { MedicalRecord } from "@/types/ai";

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

// ─── Live Recorder sub-component ─────────────────────────────────────────────

interface RecorderProps {
  language: string;
  onTranscribed: (text: string, recordId: string) => void;
}

function LiveRecorder({ language, onTranscribed }: RecorderProps) {
  const [state, setState] = useState<"idle" | "recording" | "processing">("idle");
  const [secs, setSecs] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Cleanup on unmount
  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      const mr = new MediaRecorder(stream, { mimeType: "audio/webm" });
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setPreviewUrl(url);
        stream.getTracks().forEach(t => t.stop());
      };
      mr.start(250);
      mediaRef.current = mr;
      setSecs(0);
      setState("recording");
      timerRef.current = setInterval(() => setSecs(s => s + 1), 1000);
    } catch {
      toast.error("Microphone access denied. Please allow microphone access and try again.");
    }
  };

  const stopRecording = () => {
    mediaRef.current?.stop();
    if (timerRef.current) clearInterval(timerRef.current);
    setState("idle");
  };

  const discard = () => {
    setAudioBlob(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setSecs(0);
  };

  const send = async () => {
    if (!audioBlob) return;
    setState("processing");
    try {
      const file = new File([audioBlob], `recording-${Date.now()}.webm`, { type: "audio/webm" });
      const sttResult = await aiApi.uploadAudio(file, language, "Live recording");
      const sumResult = await aiApi.summariseRecord(sttResult.record._id, language);
      onTranscribed(sttResult.transcribedText, sumResult.record._id);
      discard();
      toast.success("Recording processed — AI summary ready for your review.");
    } catch (e) {
      toast.error(apiErrorMessage(e, "Processing failed. Please try again."));
    } finally {
      setState("idle");
    }
  };

  if (state === "processing") {
    return (
      <div className="flex flex-col items-center gap-4 py-10">
        <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-secondary/10">
          <Bot className="h-8 w-8 text-secondary" />
          <div className="absolute inset-0 animate-ping rounded-full bg-secondary/20" />
        </div>
        <p className="text-sm font-semibold">Processing your recording…</p>
        <p className="text-xs text-muted-foreground">Transcribing → summarising → detecting findings</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Recording indicator */}
      <div className="flex flex-col items-center gap-6 py-6">
        {state === "recording" ? (
          <>
            <div className="relative flex h-24 w-24 cursor-pointer items-center justify-center rounded-full bg-red-100 ring-4 ring-red-200 ring-offset-2 transition-transform hover:scale-105"
              onClick={stopRecording}
            >
              <div className="absolute inset-0 animate-ping rounded-full bg-red-200/60" />
              <Mic className="relative h-9 w-9 text-red-600" />
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                <span className="text-sm font-semibold text-red-600">Recording</span>
                <span className="font-mono text-sm font-bold">{formatDuration(secs)}</span>
              </div>
              <p className="text-xs text-muted-foreground">Click the microphone to stop</p>
            </div>
            <Button
              variant="destructive"
              size="lg"
              className="gap-2"
              onClick={stopRecording}
            >
              <Square className="h-4 w-4" /> Stop Recording
            </Button>
          </>
        ) : audioBlob ? (
          <div className="w-full space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-secondary/30 bg-secondary/5 px-4 py-3">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-secondary" />
              <div className="flex-1">
                <p className="text-sm font-semibold">Recording complete</p>
                <p className="text-xs text-muted-foreground">Duration: {formatDuration(secs)}</p>
              </div>
              <button onClick={discard} className="rounded-md p-1 text-muted-foreground hover:text-destructive">
                <X className="h-4 w-4" />
              </button>
            </div>
            {previewUrl && (
              <audio controls className="w-full" src={previewUrl}>
                Your browser does not support audio playback.
              </audio>
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={discard} className="flex-1">
                <X className="h-4 w-4" /> Discard
              </Button>
              <Button onClick={send} className="flex-1">
                <Sparkles className="h-4 w-4" /> Process with AI
              </Button>
            </div>
          </div>
        ) : (
          <>
            <button
              onClick={startRecording}
              className="relative flex h-24 w-24 items-center justify-center rounded-full bg-primary/10 ring-4 ring-primary/20 ring-offset-2 transition-all hover:scale-105 hover:bg-primary/20 hover:ring-primary/40 focus:outline-none"
            >
              <Mic className="h-9 w-9 text-primary" />
            </button>
            <div className="text-center">
              <p className="text-sm font-semibold">Click to start recording</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Speak in your chosen language. Recording will be transcribed and summarised by AI.
              </p>
            </div>
          </>
        )}
      </div>

      {/* Waveform decorative bars (visual only) */}
      {state === "recording" && (
        <div className="flex h-10 items-end justify-center gap-0.5">
          {Array.from({ length: 32 }).map((_, i) => (
            <div
              key={i}
              className="w-1.5 rounded-full bg-red-400"
              style={{
                height: `${20 + Math.sin((i + secs) * 0.6) * 15 + Math.random() * 20}%`,
                animationDelay: `${i * 30}ms`,
                transition: "height 0.15s ease",
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

type Mode = "text" | "ocr" | "audio";

interface SummaryResult {
  record: MedicalRecord;
  summary: string;
  keyFindings: string[];
  mismatches: { field: string; message: string; severity: string }[];
  disclaimer: string;
  mismatchDisclaimer?: string;
}

export default function PatientAiHub() {
  const [language, setLanguage] = useState("en-IN");
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SummaryResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    if (f) setTitle(t => t || f.name.replace(/\.[^.]+$/, ""));
  };

  const removeFile = () => {
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const submit = async () => {
    if (mode === "text" && !text.trim()) {
      toast.error("Please enter some health notes to summarise.");
      return;
    }
    if (mode === "ocr" && !file) {
      toast.error("Please select a document file.");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      if (mode === "text") {
        const r = await aiApi.summarise({ text, language, title: title || "Health note summary" });
        setResult(r);
        toast.success("AI draft summary created.");
      } else if (mode === "ocr" && file) {
        const ocrR = await aiApi.uploadOcr(file, language, title);
        const sumR = await aiApi.summariseRecord(ocrR.record._id, language);
        setResult(sumR);
        toast.success("Document processed — AI draft summary ready.");
      }
    } catch (e) {
      toast.error(apiErrorMessage(e, "AI processing failed."));
    } finally {
      setLoading(false);
    }
  };

  const handleAudioDone = async (_text: string, recordId: string) => {
    try {
      const record = await aiApi.getRecord(recordId);
      setResult({
        record: record.record,
        summary: record.record.aiSummary ?? "",
        keyFindings: [],
        mismatches: record.record.aiMismatches ?? [],
        disclaimer: "",
      });
    } catch {
      // summary already shown via toast in LiveRecorder
    }
  };

  const selectedLang = LANGS.find(l => l.code === language) ?? LANGS[0];

  return (
    <div className="space-y-0">
      {/* ── Hero header ──────────────────────────────────────────────────── */}
      <div className="mb-8 overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary/80 p-8 text-white shadow-lg">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-white/15 p-2">
                <Bot className="h-5 w-5 text-white" />
              </div>
              <span className="text-xs font-semibold uppercase tracking-widest text-white/70">AI Health Assistant</span>
            </div>
            <h1 className="text-2xl font-bold leading-tight sm:text-3xl">
              Your personal health summariser
            </h1>
            <p className="max-w-xl text-sm text-white/75">
              Describe symptoms, upload a report, or record your voice — in English, Hindi, Odia or Telugu.
              The AI creates a draft summary for <span className="text-secondary font-semibold">your review</span>, then
              a <span className="text-secondary font-semibold">doctor approves</span> it. Never automatic, always human-reviewed.
            </p>
          </div>
          <div className="hidden lg:grid lg:grid-cols-2 lg:gap-3 lg:w-56">
            {[
              { n: "1", t: "You submit" },
              { n: "2", t: "AI drafts" },
              { n: "3", t: "You review" },
              { n: "4", t: "Doctor approves" },
            ].map(s => (
              <div key={s.n} className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-medium">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-secondary text-white text-[10px] font-bold">
                  {s.n}
                </span>
                {s.t}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ── Left: input area ─────────────────────────────────────────── */}
        <div className="space-y-5 lg:col-span-2">

          {/* Mode selector */}
          <div className="grid grid-cols-3 gap-3">
            {([
              { id: "text"  as Mode, icon: FileText,  label: "Type notes",         sub: "Describe in text" },
              { id: "ocr"   as Mode, icon: ScanText,  label: "Upload document",    sub: "Report / PDF / Image" },
              { id: "audio" as Mode, icon: Mic,       label: "Record voice",       sub: "Speak in your language" },
            ] as const).map(({ id, icon: Icon, label, sub }) => (
              <button
                key={id}
                onClick={() => { setMode(id); setFile(null); setResult(null); }}
                className={cn(
                  "relative flex flex-col items-start gap-1.5 rounded-2xl border p-4 text-left transition-all",
                  mode === id
                    ? "border-primary bg-primary text-white shadow-lg shadow-primary/20"
                    : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-primary/5"
                )}
              >
                <div className={cn(
                  "rounded-xl p-2",
                  mode === id ? "bg-white/20" : "bg-primary/10 text-primary"
                )}>
                  <Icon className={cn("h-5 w-5", mode === id && "text-white")} />
                </div>
                <div>
                  <p className={cn("text-sm font-semibold", mode === id ? "text-white" : "text-foreground")}>
                    {label}
                  </p>
                  <p className={cn("text-xs", mode === id ? "text-white/70" : "text-muted-foreground")}>
                    {sub}
                  </p>
                </div>
                {mode === id && (
                  <div className="absolute right-3 top-3 rounded-full bg-white/20 p-0.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                  </div>
                )}
              </button>
            ))}
          </div>

          {/* Language + title bar */}
          <Card className="p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Language
                </Label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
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
                <Label htmlFor="title" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Title (optional)
                </Label>
                <Input
                  id="title"
                  placeholder="e.g. Blood test Nov 2026"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="h-11"
                />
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
                  {mode === "text" ? "Health Notes" : mode === "ocr" ? "Document Upload" : "Voice Recording"}
                </span>
              </div>
              <Badge variant="secondary" className="text-xs">
                {selectedLang.label} · {selectedLang.native}
              </Badge>
            </div>

            <div className="p-5">
              {/* TEXT MODE */}
              {mode === "text" && (
                <div className="space-y-3">
                  <textarea
                    className="w-full resize-none rounded-xl border border-input bg-muted/30 p-4 text-sm leading-relaxed placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    rows={9}
                    placeholder={
                      language === "hi-IN"
                        ? "यहाँ अपनी स्वास्थ्य जानकारी लिखें — लक्षण, परीक्षण परिणाम, दवाइयाँ, या कोई स्वास्थ्य संबंधी चिंताएँ..."
                        : language === "or-IN"
                        ? "ଏଠାରେ ଆପଣଙ୍କ ସ୍ୱାସ୍ଥ୍ୟ ସୂଚନା ଲିଖନ୍ତୁ — ଲକ୍ଷଣ, ପରୀକ୍ଷା ଫଳ, ଔଷଧ..."
                        : language === "te-IN"
                        ? "మీ ఆరోగ్య సమాచారాన్ని ఇక్కడ రాయండి — లక్షణాలు, పరీక్ష ఫలితాలు, మందులు..."
                        : "Describe your symptoms, test results, medications, or any health concerns. The AI will create a structured summary for your doctor..."
                    }
                    value={text}
                    onChange={e => setText(e.target.value)}
                  />
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      Write in {selectedLang.label} — the AI will respond in the same language.
                    </p>
                    <span className="text-xs text-muted-foreground">{text.length}/8000</span>
                  </div>
                  <Button
                    className="w-full h-11 text-sm"
                    disabled={loading || !text.trim()}
                    onClick={submit}
                  >
                    {loading ? (
                      <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Analysing…</>
                    ) : (
                      <><Sparkles className="h-4 w-4" /> Generate AI Summary</>
                    )}
                  </Button>
                </div>
              )}

              {/* OCR MODE */}
              {mode === "ocr" && (
                <div className="space-y-4">
                  <div
                    className="flex cursor-pointer flex-col items-center gap-4 rounded-xl border-2 border-dashed border-border bg-muted/20 px-6 py-10 text-center transition-colors hover:border-primary/50 hover:bg-primary/5"
                    onClick={() => fileRef.current?.click()}
                  >
                    <div className="rounded-2xl bg-primary/10 p-4 text-primary">
                      <Upload className="h-7 w-7" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Click to upload a document</p>
                      <p className="mt-1 text-xs text-muted-foreground">Lab reports, prescriptions, discharge summaries — PNG, JPG, PDF · Max 10MB</p>
                    </div>
                    <input ref={fileRef} type="file" className="hidden" accept="image/*,.pdf" onChange={handleFile} />
                  </div>

                  {file && (
                    <div className="flex items-center justify-between rounded-xl border border-secondary/30 bg-secondary/5 px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-secondary/20 p-2 text-secondary">
                          <ScanText className="h-4 w-4" />
                        </div>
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

                  <Button
                    className="w-full h-11 text-sm"
                    disabled={loading || !file}
                    onClick={submit}
                  >
                    {loading ? (
                      <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Processing OCR…</>
                    ) : (
                      <><Sparkles className="h-4 w-4" /> Extract & Summarise</>
                    )}
                  </Button>
                </div>
              )}

              {/* LIVE AUDIO MODE */}
              {mode === "audio" && (
                <LiveRecorder language={language} onTranscribed={handleAudioDone} />
              )}
            </div>
          </Card>

          {/* ── AI Result ─────────────────────────────────────────────── */}
          {result && (
            <div className="overflow-hidden rounded-2xl border border-secondary/30 shadow-lg">
              {/* Header */}
              <div className="flex items-center justify-between bg-gradient-to-r from-secondary to-secondary/80 px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-white/20 p-2">
                    <Sparkles className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-white">AI Draft Summary</p>
                    <p className="text-xs text-white/70">Generated · awaiting your review</p>
                  </div>
                </div>
                <Badge className="bg-white/20 text-white border-0 hover:bg-white/30">Not a diagnosis</Badge>
              </div>

              {/* Disclaimer */}
              <div className="border-b border-amber-200 bg-amber-50 px-6 py-3 text-xs text-amber-800">
                ⚠️ <span className="font-semibold">AI-generated draft.</span> This is not a medical diagnosis or prescription.
                You must review, correct if needed, and approve it — then a doctor reviews it before clinical use.
              </div>

              {/* Summary body */}
              <div className="bg-card p-6 space-y-6">
                {/* Main summary */}
                <div>
                  <p className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Summary</p>
                  <div className="rounded-xl bg-muted/40 p-5 text-sm leading-relaxed whitespace-pre-line border border-border">
                    {result.summary}
                  </div>
                </div>

                {/* Key findings */}
                {result.keyFindings?.length > 0 && (
                  <div>
                    <p className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Key Findings</p>
                    <div className="space-y-2">
                      {result.keyFindings.map((f, i) => (
                        <div key={i} className="flex items-start gap-3 rounded-xl bg-primary/5 border border-primary/10 px-4 py-3">
                          <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-white text-[10px] font-bold">
                            {i + 1}
                          </div>
                          <p className="text-sm text-foreground">{f}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Mismatches */}
                {result.mismatches?.length > 0 && (
                  <div>
                    <p className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Flagged Discrepancies</p>
                    <MismatchList mismatches={result.mismatches as never} />
                  </div>
                )}

                {/* CTA */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border bg-muted/30 px-5 py-4">
                  <div>
                    <p className="text-sm font-semibold">Next step: Review & Approve</p>
                    <p className="text-xs text-muted-foreground">Correct anything inaccurate before the doctor sees it.</p>
                  </div>
                  <Button asChild size="sm" className="shrink-0">
                    <Link to={`/app/patient/ai-review/${result.record._id}`}>
                      Review & Approve <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Right: sidebar ────────────────────────────────────────────── */}
        <div className="space-y-5">
          {/* Workflow steps */}
          <Card className="overflow-hidden">
            <div className="bg-primary/5 border-b border-border px-5 py-4">
              <p className="text-sm font-semibold">How it works</p>
            </div>
            <div className="divide-y divide-border">
              {[
                { n: 1, title: "Submit", desc: "Type, upload a document, or record your voice.", active: !result },
                { n: 2, title: "AI Draft", desc: "AI creates a structured summary with key findings.", active: false },
                { n: 3, title: "You Review", desc: "Correct anything inaccurate and approve.", active: !!result && !result.record.approvedByPatient },
                { n: 4, title: "Doctor Approves", desc: "A qualified doctor reviews and adds a clinical note.", active: !!result?.record.approvedByPatient && !result.record.doctorApproved },
                { n: 5, title: "Clinical Record", desc: "Approved summary is available for consultations.", active: !!result?.record.doctorApproved },
              ].map(step => (
                <div key={step.n} className={cn("flex gap-4 px-5 py-4 transition-colors", step.active && "bg-secondary/5")}>
                  <div className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    step.active ? "bg-secondary text-white shadow-md" : "bg-muted text-muted-foreground"
                  )}>
                    {step.n}
                  </div>
                  <div>
                    <p className={cn("text-sm font-semibold", step.active ? "text-secondary" : "text-foreground")}>
                      {step.title}
                    </p>
                    <p className="text-xs text-muted-foreground">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Safety box */}
          <Card className="border-red-100 bg-red-50 p-5">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-red-700">Safety Guarantee</p>
            <ul className="space-y-1.5 text-xs text-red-700">
              {[
                "AI never diagnoses diseases",
                "AI never prescribes medicines",
                "Every summary is doctor-reviewed",
                "You can correct the AI at any time",
                "All access is consent-controlled",
              ].map(item => (
                <li key={item} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                  {item}
                </li>
              ))}
            </ul>
          </Card>

          {/* My summaries link */}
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
