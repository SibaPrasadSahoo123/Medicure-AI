import { Link } from "react-router-dom";
import { ArrowRight, Bot, CheckCircle2, Circle, Clock, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { AiDisclaimer } from "@/components/ai/AiDisclaimer";
import { useApi } from "@/hooks/useApi";
import { aiApi } from "@/services/ai";
import type { MedicalRecord } from "@/types/ai";

function statusChip(r: MedicalRecord) {
  if (r.doctorApproved)
    return <Badge variant="success"><CheckCircle2 className="h-3 w-3" /> Doctor approved</Badge>;
  if (r.approvedByPatient)
    return <Badge variant="default"><Clock className="h-3 w-3" /> Awaiting doctor</Badge>;
  return <Badge variant="warning"><Circle className="h-3 w-3" /> Awaiting your review</Badge>;
}

export default function AiSummaryList() {
  const { data, loading, error, refetch } = useApi(() => aiApi.listRecords({ limit: 50 }));

  if (loading) return <div className="space-y-4"><PageHeader title="My AI Summaries" /><SectionLoader /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const records = (data as { items: MedicalRecord[] } | null)?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My AI Summaries"
        description="AI-assisted drafts from your uploaded documents and health notes."
        actions={
          <Button asChild>
            <Link to="/app/patient/ai-upload">
              <Sparkles className="h-4 w-4" /> New summary
            </Link>
          </Button>
        }
      />

      <AiDisclaimer compact />

      {records.length === 0 ? (
        <EmptyState
          icon={Bot}
          title="No AI summaries yet"
          description="Upload a medical document or describe your health concerns to generate your first AI-assisted draft summary."
          action={
            <Button asChild><Link to="/app/patient/ai-upload"><Sparkles className="h-4 w-4" /> Get started</Link></Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {records.map(r => (
            <Card key={r._id} className="p-5 hover:shadow-card-hover transition-shadow">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold leading-snug">{r.title || "AI Summary"}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {new Date(r.createdAt!).toLocaleDateString()} · {r.sourceLanguage?.toUpperCase() ?? "EN"}
                  </p>
                </div>
                {statusChip(r)}
              </div>

              {r.aiMismatches && r.aiMismatches.length > 0 && (
                <div className="mt-3">
                  <Badge variant="warning">
                    {r.aiMismatches.length} mismatch{r.aiMismatches.length > 1 ? "es" : ""} flagged
                  </Badge>
                </div>
              )}

              {r.aiSummary && (
                <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">
                  {r.patientCorrected || r.aiSummary}
                </p>
              )}

              {r.doctorApproved && r.doctorReviewNote && (
                <div className="mt-3 rounded-lg border border-primary/20 bg-primary/5 p-2.5 text-xs">
                  <span className="font-semibold text-primary">Doctor note: </span>
                  {r.doctorReviewNote}
                </div>
              )}

              <div className="mt-4">
                <Button asChild size="sm" variant={r.approvedByPatient ? "outline" : "default"} className="w-full">
                  <Link to={`/app/patient/ai-review/${r._id}`}>
                    {r.approvedByPatient ? "View details" : "Review & approve"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
