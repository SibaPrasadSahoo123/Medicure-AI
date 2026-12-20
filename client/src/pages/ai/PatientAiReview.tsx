import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { AiDisclaimer } from "@/components/ai/AiDisclaimer";
import { MismatchList } from "@/components/ai/MismatchAlert";
import { GeminiAnalysisCard } from "@/components/ai/GeminiAnalysisCard";
import { AiWorkflowStepper, type WorkflowStep } from "@/components/ai/AiWorkflowStepper";
import { aiApi } from "@/services/ai";
import { apiErrorMessage } from "@/services/api";
import type { MedicalRecord } from "@/types/ai";

export default function PatientAiReview() {
  const { id } = useParams<{ id: string }>();
  const [record, setRecord] = useState<MedicalRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [correctedText, setCorrectedText] = useState("");
  const [approving, setApproving] = useState(false);

  useEffect(() => {
    if (!id) return;
    aiApi.getRecord(id)
      .then(d => {
        setRecord(d.record);
        setCorrectedText(d.record.patientCorrected || d.record.aiSummary || "");
      })
      .catch(e => setError(apiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const approve = async () => {
    if (!id || !record) return;
    setApproving(true);
    try {
      const r = await aiApi.patientApprove(id, editing ? correctedText : undefined);
      setRecord(r.record);
      setEditing(false);
      toast.success("Summary approved — a doctor will review it next.");
    } catch (e) {
      toast.error(apiErrorMessage(e, "Approval failed"));
    } finally {
      setApproving(false);
    }
  };

  if (loading) return <div className="space-y-4"><PageHeader title="Review AI Summary" /><SectionLoader lines={6} /></div>;
  if (error || !record) return <div className="space-y-4"><PageHeader title="Review AI Summary" /><ErrorState message={error ?? "Record not found"} /></div>;

  const steps: WorkflowStep[] = [
    { label: "AI summary created", description: "", status: "complete" },
    {
      label: "Patient review & approval",
      description: record.approvedByPatient
        ? `Approved ${record.patientApprovedAt ? new Date(record.patientApprovedAt).toLocaleDateString() : ""}`
        : "Your step — review and approve below.",
      status: record.approvedByPatient ? "complete" : "current",
    },
    {
      label: "Doctor clinical review",
      description: record.doctorApproved ? "Approved by doctor" : "Pending patient approval first.",
      status: record.doctorApproved ? "complete" : record.approvedByPatient ? "current" : "pending",
    },
    {
      label: "Enters clinical record",
      description: "",
      status: record.doctorApproved ? "complete" : "pending",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Review AI Summary"
        description={record.title ?? "AI-generated health summary"}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <AiDisclaimer />

          {/* Gemini structured analysis (schema-validated on the server) */}
          {record.metadata?.geminiAnalysis && (
            <GeminiAnalysisCard
              analysis={record.metadata.geminiAnalysis}
              modelName={record.metadata.geminiModel}
              reviewStatus={record.metadata.reviewStatus}
              showDoctorPendingBanner={!record.doctorApproved}
            />
          )}

          {/* Original extracted text */}
          {record.extractedText && (
            <Card className="p-5">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Extracted / transcribed text (source)
              </p>
              <pre className="whitespace-pre-wrap text-sm text-muted-foreground">{record.extractedText}</pre>
            </Card>
          )}

          {/* AI summary */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">AI Draft Summary</p>
                <p className="text-xs text-muted-foreground">Read carefully. Correct anything that is inaccurate before approving.</p>
              </div>
              {!record.approvedByPatient && (
                <Button variant="outline" size="sm" onClick={() => setEditing(e => !e)}>
                  <Pencil className="h-3.5 w-3.5" /> {editing ? "Cancel edit" : "Edit"}
                </Button>
              )}
            </div>

            {editing ? (
              <div className="space-y-1.5">
                <Label htmlFor="correction">Your corrected version</Label>
                <textarea
                  id="correction"
                  className="w-full rounded-lg border border-input bg-background p-3.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  rows={8}
                  value={correctedText}
                  onChange={e => setCorrectedText(e.target.value)}
                />
              </div>
            ) : (
              <div className="rounded-xl bg-muted/30 p-4 text-sm leading-relaxed whitespace-pre-line">
                {record.patientCorrected || record.aiSummary}
              </div>
            )}

            {record.aiMismatches && record.aiMismatches.length > 0 && (
              <MismatchList mismatches={record.aiMismatches} />
            )}

            {record.approvedByPatient ? (
              <div className="flex items-center gap-2 rounded-lg border border-secondary/40 bg-secondary/5 px-4 py-3 text-sm text-secondary">
                <CheckCircle2 className="h-4 w-4" />
                <span className="font-medium">You approved this summary on {record.patientApprovedAt ? new Date(record.patientApprovedAt).toLocaleDateString() : "—"}</span>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-4 py-3">
                <p className="text-sm text-muted-foreground">
                  By approving you confirm the summary is accurate to the best of your knowledge.
                </p>
                <Button onClick={approve} disabled={approving} className="ml-4 shrink-0">
                  {approving ? "Approving…" : <><CheckCircle2 className="h-4 w-4" /> Approve</>}
                </Button>
              </div>
            )}

            {record.approvedByPatient && !record.doctorApproved && (
              <p className="text-xs text-muted-foreground">
                Waiting for a doctor to review. You will be notified when it's done.
              </p>
            )}

            {record.doctorApproved && (
              <div className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-4">
                <p className="text-sm font-semibold text-primary">Doctor has reviewed and approved</p>
                <p className="text-sm"><span className="font-medium">Doctor's note:</span> {record.doctorReviewNote}</p>
                <p className="text-xs text-muted-foreground">
                  Approved {record.doctorApprovedAt ? new Date(record.doctorApprovedAt).toLocaleDateString() : ""}
                </p>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <p className="mb-4 text-sm font-semibold">Workflow status</p>
            <AiWorkflowStepper steps={steps} />
          </Card>
          <Button asChild variant="outline" className="w-full">
            <Link to="/app/patient/ai-summary">
              <ArrowRight className="h-4 w-4" /> All my AI summaries
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
