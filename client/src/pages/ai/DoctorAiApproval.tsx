import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { AiDisclaimer } from "@/components/ai/AiDisclaimer";
import { MismatchList } from "@/components/ai/MismatchAlert";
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
            <Card className="space-y-4 p-5 lg:col-span-2">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-base font-semibold">{selected.title || "AI Summary"}</h2>
                  <p className="text-xs text-muted-foreground">
                    Patient approved · {selected.sourceLanguage}
                  </p>
                </div>
                <Badge variant="secondary">AI-generated draft</Badge>
              </div>

              {/* Patient's (possibly corrected) text */}
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {selected.patientCorrected ? "Patient-corrected summary" : "AI summary (unedited by patient)"}
                </p>
                <div className="rounded-xl bg-muted/30 p-4 text-sm leading-relaxed whitespace-pre-line">
                  {selected.patientCorrected || selected.aiSummary}
                </div>
              </div>

              {/* Extracted source text */}
              {selected.extractedText && (
                <details className="text-sm">
                  <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    View source (extracted / transcribed)
                  </summary>
                  <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-muted/30 p-3 text-xs text-muted-foreground">
                    {selected.extractedText}
                  </pre>
                </details>
              )}

              {selected.aiMismatches && selected.aiMismatches.length > 0 && (
                <MismatchList mismatches={selected.aiMismatches} />
              )}

              {/* Doctor review note */}
              <div className="space-y-1.5">
                <Label htmlFor="review-note">
                  Your clinical review note <span className="text-destructive">*</span>
                </Label>
                <textarea
                  id="review-note"
                  className="w-full rounded-lg border border-input bg-background p-3.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  rows={4}
                  placeholder="Add your clinical observations. This note will appear in the audit trail and be visible to the patient. Do NOT write a diagnosis or prescription here."
                  value={reviewNote}
                  onChange={e => setReviewNote(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Required. No diagnosis or prescription — those belong in a formal Consultation.
                </p>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
                <Button onClick={approve} disabled={approving || !reviewNote.trim()}>
                  {approving ? "Approving…" : <><CheckCircle2 className="h-4 w-4" /> Approve for clinical use</>}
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
    </div>
  );
}
