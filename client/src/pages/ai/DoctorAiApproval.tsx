import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { AiDisclaimer } from "@/components/ai/AiDisclaimer";
import { MismatchList } from "@/components/ai/MismatchAlert";
import { GeminiAnalysisCard } from "@/components/ai/GeminiAnalysisCard";
import { aiApi } from "@/services/ai";
import { apiErrorMessage } from "@/services/api";
import type { MedicalRecord } from "@/types/ai";

export default function DoctorAiApproval() {
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [selected, setSelected] = useState<MedicalRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [approving, setApproving] = useState(false);

  // Rejection flow state
  const [rejectDialog, setRejectDialog] = useState<MedicalRecord | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejecting, setRejecting] = useState(false);

  const load = () => {
    setLoading(true);
    aiApi.listRecords({ limit: 50 })
      .then(d => {
        const pending = d.items.filter(r => r.approvedByPatient && !r.doctorApproved);
        setRecords(pending);
      })
      .catch(e => setError(apiErrorMessage(e)))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const approve = async () => {
    if (!selected || !reviewNote.trim()) {
      toast.error("A review note is required before approving.");
      return;
    }
    setApproving(true);
    try {
      await aiApi.doctorApprove(selected._id, reviewNote);
      toast.success("AI summary approved for clinical use.");
      setSelected(null);
      setReviewNote("");
      load();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Approval failed"));
    } finally {
      setApproving(false);
    }
  };

  const reject = async () => {
    if (!rejectDialog || !rejectReason.trim()) {
      toast.error("A rejection reason is required.");
      return;
    }
    setRejecting(true);
    try {
      await aiApi.doctorReject(rejectDialog._id, rejectReason);
      toast.success("AI summary rejected — the patient has been notified.");
      setRejectDialog(null);
      setRejectReason("");
      setSelected(null);
      load();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Rejection failed"));
    } finally {
      setRejecting(false);
    }
  };

  if (loading) return <div className="space-y-4"><PageHeader title="AI Summaries — Doctor Review" /><SectionLoader /></div>;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Summaries — Doctor Review"
        description="Review patient-approved AI summaries. Add a clinical note and approve for record use."
      />

      <AiDisclaimer variant="default" />

      {/* Safety reminder */}
      <Card className="border-amber-200 bg-amber-50 p-4">
        <div className="flex gap-2.5">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="text-sm text-amber-800">
            <p className="font-semibold">Clinical responsibility reminder</p>
            <p className="mt-0.5">
              Approving a summary makes it available for consultation reference only. It is{" "}
              <strong>not a diagnosis or prescription</strong>. Those require a formal consultation
              recorded in Consultations. Your review note will be stored in the audit trail.
            </p>
          </div>
        </div>
      </Card>

      {records.length === 0 && !selected ? (
        <EmptyState
          icon={CheckCircle2}
          title="No summaries pending your review"
          description="When patients approve an AI summary it will appear here."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Record list */}
          <div className="space-y-3">
            <p className="text-sm font-semibold text-muted-foreground">
              Pending review ({records.length})
            </p>
            {records.map(r => (
              <button
                key={r._id}
                className={`w-full rounded-xl border p-4 text-left transition-all hover:border-primary/40 hover:shadow-sm ${
                  selected?._id === r._id ? "border-primary bg-primary/5" : "border-border bg-card"
                }`}
                onClick={() => { setSelected(r); setReviewNote(""); }}
              >
                <p className="text-sm font-semibold">{r.title || "AI Summary"}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {r.sourceLanguage?.toUpperCase()} · {new Date(r.createdAt!).toLocaleDateString()}
                </p>
                {r.aiMismatches && r.aiMismatches.length > 0 && (
                  <Badge variant="warning" className="mt-2">
                    {r.aiMismatches.length} mismatch{r.aiMismatches.length > 1 ? "es" : ""}
                  </Badge>
                )}
              </button>
            ))}
          </div>

          {/* Detail + approval */}
          {selected ? (
            <Card className="space-y-5 p-5 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">{selected.title || "AI Summary"}</h2>
                  <p className="text-xs text-muted-foreground">
                    Patient approved · {selected.sourceLanguage}
                    {selected.metadata?.geminiModel && ` · Gemini ${selected.metadata.geminiModel}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">AI-generated draft</Badge>
                  {selected.metadata?.reviewStatus && (
                    <Badge variant={
                      selected.metadata.reviewStatus === "approved" ? "success"
                      : selected.metadata.reviewStatus === "rejected" ? "danger"
                      : "secondary"
                    } className="capitalize">
                      {selected.metadata.reviewStatus.replace("_", " ")}
                    </Badge>
                  )}
                </div>
              </div>

              {/* Gemini structured analysis */}
              {selected.metadata?.geminiAnalysis ? (
                <GeminiAnalysisCard
                  analysis={selected.metadata.geminiAnalysis}
                  modelName={selected.metadata.geminiModel}
                  reviewStatus={selected.metadata.reviewStatus}
                  showDoctorPendingBanner={false}
                />
              ) : (
                <>
                  {/* Fallback: plain AI summary text for older records */}
                  <div>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {selected.patientCorrected ? "Patient-corrected summary" : "AI summary"}
                    </p>
                    <div className="rounded-xl bg-muted/30 p-4 text-sm leading-relaxed whitespace-pre-line">
                      {selected.patientCorrected || selected.aiSummary}
                    </div>
                  </div>
                  {selected.aiMismatches && selected.aiMismatches.length > 0 && (
                    <MismatchList mismatches={selected.aiMismatches} />
                  )}
                </>
              )}

              {/* Original patient-confirmed symptoms */}
              {selected.extractedText && (
                <details className="text-sm">
                  <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    View original patient-confirmed symptom text
                  </summary>
                  <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-muted/30 p-3 text-xs text-muted-foreground">
                    {selected.extractedText}
                  </pre>
                </details>
              )}

              {/* Doctor clinical note */}
              <div className="space-y-1.5">
                <Label htmlFor="review-note">
                  Your clinical review note <span className="text-destructive">*</span>
                </Label>
                <textarea
                  id="review-note"
                  className="w-full rounded-lg border border-input bg-background p-3.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  rows={4}
                  placeholder="Add your clinical observations. This note is stored in the audit trail and shown to the patient. Do NOT write a diagnosis or prescription here — those belong in a formal Consultation."
                  value={reviewNote}
                  onChange={e => setReviewNote(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Required for both approval and rejection. No diagnosis or prescription here.
                </p>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
                <Button
                  variant="outline"
                  className="gap-1.5 text-destructive hover:text-destructive"
                  disabled={approving || !reviewNote.trim()}
                  onClick={() => { setRejectDialog(selected); setRejectReason(reviewNote); }}
                >
                  <XCircle className="h-4 w-4" /> Reject
                </Button>
                <Button
                  onClick={approve}
                  disabled={approving || !reviewNote.trim()}
                  className="gap-1.5"
                >
                  {approving
                    ? "Approving…"
                    : <><CheckCircle2 className="h-4 w-4" /> Approve for clinical use</>
                  }
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="flex items-center justify-center p-10 text-center text-muted-foreground lg:col-span-2">
              <div>
                <ShieldCheck className="mx-auto mb-3 h-8 w-8 opacity-30" />
                <p className="text-sm">Select a record on the left to review it.</p>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ── Reject Dialog ── */}
      <Dialog open={!!rejectDialog} onOpenChange={v => { if (!v) setRejectDialog(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-destructive" />
              Reject AI Summary
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1 text-sm">
            <p className="text-muted-foreground">
              The patient will be notified and asked to review your note and resubmit corrections.
            </p>
            <div className="space-y-1">
              <Label>Reason for rejection <span className="text-destructive">*</span></Label>
              <textarea
                className="w-full rounded-lg border border-input bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                rows={4}
                placeholder="Explain what needs to be corrected or what information is missing…"
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialog(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={!rejectReason.trim() || rejecting}
              onClick={reject}
            >
              {rejecting ? "Rejecting…" : "Confirm rejection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
