/**
 * 8.4 — Authorised photo upload + AI mismatch flag review.
 */
import { useState, useRef } from "react";
import {
  Camera, Upload, AlertTriangle, CheckCircle, Info, XCircle, Eye,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApi } from "@/hooks/useApi";
import { useCaregiverGuard } from "@/hooks/useCaregiverGuard";
import { NoAccessState } from "@/components/caregiver/NoAccessState";
import { caregiversService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { formatDateTime } from "@/lib/format";
import type { PhotoReview, AiMismatch } from "@/types";

const API_BASE = "http://localhost:5000";

const SEVERITY_CONFIG: Record<
  AiMismatch["severity"],
  { label: string; color: string; bg: string; icon: React.ReactNode }
> = {
  critical: {
    label: "Critical",
    color: "text-red-700",
    bg: "bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800",
    icon: <XCircle className="h-4 w-4 text-red-600" />,
  },
  warning: {
    label: "Warning",
    color: "text-amber-700",
    bg: "bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800",
    icon: <AlertTriangle className="h-4 w-4 text-amber-600" />,
  },
  info: {
    label: "Info",
    color: "text-blue-700",
    bg: "bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800",
    icon: <Info className="h-4 w-4 text-blue-500" />,
  },
};

const REVIEW_STATUS_CONFIG: Record<
  PhotoReview["reviewStatus"],
  { label: string; variant: "default" | "warning" | "danger" | "success" | "secondary" | "outline" }
> = {
  pending:    { label: "Pending review",  variant: "warning" },
  resolved:   { label: "Resolved",        variant: "success" },
  escalated:  { label: "Escalated",       variant: "danger" },
};

export default function CarePhotoUpload() {
  const guard = useCaregiverGuard();
  const [activeTab, setActiveTab] = useState<"upload" | "flags">("upload");

  // Upload state
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const [lastResult, setLastResult] = useState<{
    mismatches: AiMismatch[];
    disclaimer: string;
    hasMismatches: boolean;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Photos list
  const {
    data: photosData,
    loading: photosLoading,
    error: photosErr,
    refetch: refetchPhotos,
  } = useApi(() => caregiversService.listPhotos({ limit: 50 }), []);

  // Guard early returns — after all hooks
  if (guard.loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Care Photos & AI Review" />
        <SectionLoader lines={4} />
      </div>
    );
  }
  if (guard.noAccess || guard.expired || guard.revoked) {
    return (
      <div className="space-y-6">
        <PageHeader title="Care Photos & AI Review" />
        <NoAccessState state={guard.state} onRefetch={guard.refetch} />
      </div>
    );
  }
  if (guard.accessError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Care Photos & AI Review" />
        <ErrorState message={guard.accessError} onRetry={guard.refetch} />
      </div>
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast.error("Only image files are allowed");
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      toast.error("File must be under 10 MB");
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setLastResult(null);
  };

  const handleUpload = async () => {
    if (!file) {
      toast.error("Please select a photo first");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("photo", file);
      if (title) fd.append("title", title);
      const res = await caregiversService.uploadPhoto(fd);
      setLastResult({
        mismatches: res.mismatches,
        disclaimer: res.disclaimer,
        hasMismatches: res.hasMismatches,
      });
      if (res.hasMismatches) {
        toast.warning(`Upload complete — ${res.mismatches.length} mismatch(es) detected`);
      } else {
        toast.success("Photo uploaded — no mismatches detected");
      }
      refetchPhotos();
      setFile(null);
      setPreview(null);
      setTitle("");
    } catch (e) {
      toast.error(apiErrorMessage(e, "Upload failed"));
    } finally {
      setUploading(false);
    }
  };

  const pendingFlags = (photosData?.items ?? []).filter(
    (p: PhotoReview) => p.hasMismatch && p.reviewStatus === "pending"
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Care Photos & AI Review"
        description="Upload care photos for AI analysis. Any discrepancies will be flagged for doctor review."
      />

      {/* AI safety notice */}
      <Card className="border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-900/5 p-4">
        <div className="flex gap-2 text-sm">
          <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
          <p className="text-amber-800 dark:text-amber-300">
            AI analysis provides warnings only. All flagged mismatches require review by a
            qualified doctor before any clinical decision is made.
          </p>
        </div>
      </Card>

      <Tabs value={activeTab} onValueChange={v => setActiveTab(v as typeof activeTab)}>
        <TabsList>
          <TabsTrigger value="upload">
            <Upload className="h-4 w-4 mr-1.5" />Upload Photo
          </TabsTrigger>
          <TabsTrigger value="flags">
            <AlertTriangle className="h-4 w-4 mr-1.5" />
            AI Flags
            {pendingFlags.length > 0 && (
              <Badge variant="warning" className="ml-1.5 text-xs">
                {pendingFlags.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ── Upload tab ── */}
        <TabsContent value="upload" className="mt-4 space-y-4">
          <Card className="p-5">
            {/* Drop zone */}
            <div
              className="relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border p-8 cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => fileRef.current?.click()}
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={handleFileChange}
              />
              {preview ? (
                <img
                  src={preview}
                  alt="Preview"
                  className="max-h-48 rounded-lg object-contain"
                />
              ) : (
                <>
                  <Camera className="h-10 w-10 text-muted-foreground mb-3" />
                  <p className="text-sm font-medium">Click to select a photo</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    PNG, JPG, WebP — max 10 MB
                  </p>
                </>
              )}
            </div>

            {file && (
              <div className="mt-3 space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">
                    Title (optional)
                  </label>
                  <input
                    className="input-base"
                    placeholder="e.g. Medication box — morning dose"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setFile(null);
                      setPreview(null);
                      setLastResult(null);
                    }}
                  >
                    Clear
                  </Button>
                  <Button size="sm" disabled={uploading} onClick={handleUpload}>
                    <Upload className="h-3.5 w-3.5 mr-1" />
                    {uploading ? "Analysing…" : "Upload & Analyse"}
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {/* Result after upload */}
          {lastResult && (
            <Card className="p-4">
              <p className="text-sm font-semibold mb-2">Analysis Result</p>
              {lastResult.mismatches.length === 0 ? (
                <div className="flex items-center gap-2 text-green-700">
                  <CheckCircle className="h-4 w-4" />
                  <span className="text-sm">No discrepancies detected.</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {lastResult.mismatches.map((m, i) => (
                    <MismatchCard key={i} mismatch={m} />
                  ))}
                </div>
              )}
              {lastResult.disclaimer && (
                <p className="text-xs text-muted-foreground mt-3">{lastResult.disclaimer}</p>
              )}
            </Card>
          )}
        </TabsContent>

        {/* ── AI Flags tab ── */}
        <TabsContent value="flags" className="mt-4 space-y-4">
          {photosLoading && <SectionLoader lines={3} />}
          {photosErr && <ErrorState message={photosErr} onRetry={refetchPhotos} />}

          {!photosLoading && !photosErr && (photosData?.items ?? []).length === 0 && (
            <EmptyState
              icon={CheckCircle}
              title="No photos uploaded yet"
              description="Photos you upload will appear here with their AI analysis results."
            />
          )}

          {(photosData?.items ?? []).map((rec: PhotoReview) => {
            const rsCfg = REVIEW_STATUS_CONFIG[rec.reviewStatus];
            return (
              <Card key={rec._id} className="p-4">
                <div className="flex items-start justify-between mb-3 flex-wrap gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {rec.fileUrl && (
                      <a
                        href={`${API_BASE}${rec.fileUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline flex items-center gap-1"
                      >
                        <Eye className="h-3.5 w-3.5" /> View photo
                      </a>
                    )}
                    <span className="text-sm font-medium">
                      {rec.title ?? "Care photo"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={rsCfg.variant}>{rsCfg.label}</Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTime(rec.createdAt)}
                    </span>
                  </div>
                </div>

                {rec.detectedMedicine && (
                  <div className="mb-3 rounded-lg bg-muted/40 px-3 py-2 text-sm">
                    <span className="text-muted-foreground">Detected: </span>
                    <span className="font-medium">{rec.detectedMedicine}</span>
                    {rec.detectedStrength && (
                      <span className="text-muted-foreground"> · {rec.detectedStrength}</span>
                    )}
                    {rec.expectedMedicine && (
                      <>
                        <span className="text-muted-foreground"> vs Expected: </span>
                        <span className="font-medium">{rec.expectedMedicine}</span>
                        {rec.expectedStrength && (
                          <span className="text-muted-foreground"> · {rec.expectedStrength}</span>
                        )}
                      </>
                    )}
                  </div>
                )}

                {rec.mismatches.length === 0 ? (
                  <div className="flex items-center gap-2 text-green-700 text-sm">
                    <CheckCircle className="h-4 w-4" />
                    No discrepancies detected.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {rec.mismatches.map((m, i) => (
                      <MismatchCard key={i} mismatch={m} />
                    ))}
                  </div>
                )}

                {rec.aiDisclaimer && (
                  <p className="text-xs text-muted-foreground mt-3">{rec.aiDisclaimer}</p>
                )}

                {rec.reviewStatus === "pending" && rec.hasMismatch && (
                  <p className="text-xs text-amber-700 mt-2 font-medium">
                    ⚠️ Pending doctor review — not yet approved for clinical use.
                  </p>
                )}
              </Card>
            );
          })}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function MismatchCard({ mismatch: m }: { mismatch: AiMismatch }) {
  const cfg = SEVERITY_CONFIG[m.severity];
  return (
    <div className={`flex gap-2 rounded-lg border p-3 ${cfg.bg}`}>
      <span className="mt-0.5 shrink-0">{cfg.icon}</span>
      <div className="min-w-0">
        <p className={`text-xs font-semibold uppercase tracking-wide ${cfg.color}`}>
          {cfg.label} · {m.field.replace(/_/g, " ")}
        </p>
        <p className="text-sm mt-0.5">{m.message}</p>
        {(m.detected || m.expected) && (
          <div className="flex flex-wrap gap-3 mt-1 text-xs text-muted-foreground">
            {m.detected && (
              <span>
                Detected: <span className="font-medium text-foreground">{m.detected}</span>
              </span>
            )}
            {m.expected && (
              <span>
                Expected: <span className="font-medium text-foreground">{m.expected}</span>
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
