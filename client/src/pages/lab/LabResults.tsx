import { useRef, useState } from "react";
import {
  Upload,
  Send,
  FileText,
  ChevronLeft,
  ChevronRight,
  Paperclip,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useApi } from "@/hooks/useApi";
import { labService } from "@/services/resources";
import { apiErrorMessage, API_BASE } from "@/services/api";
import type { LabOrder, LabResult, ListResponse } from "@/types";

const RESULT_STATUS_BADGE: Record<
  string,
  { label: string; variant: "default" | "secondary" | "success" | "warning" | "danger" }
> = {
  pending:        { label: "Pending",         variant: "warning" },
  verified:       { label: "Verified",        variant: "default" },
  sent_to_doctor: { label: "Sent to Doctor",  variant: "secondary" },
  reviewed:       { label: "Reviewed",        variant: "success" },
};

function ResultStatusBadge({ status }: { status: string }) {
  const cfg = RESULT_STATUS_BADGE[status] ?? { label: status, variant: "default" as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

function testName(r: LabResult): string {
  if (typeof r.labOrderId === "object" && r.labOrderId !== null) return r.labOrderId.testName;
  return "—";
}

function patientLabel(r: LabResult): string {
  if (typeof r.patientId === "object" && r.patientId !== null) return r.patientId.name;
  return "—";
}

// ── Upload dialog ─────────────────────────────────────────────────────────────

interface UploadDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function UploadDialog({ open, onClose, onSuccess }: UploadDialogProps) {
  const [orderId, setOrderId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Load orders that are in "completed" status (ready for result upload)
  const { data: ordersData } = useApi<ListResponse<LabOrder>>(
    () => labService.listOrders({ limit: 100 }),
    []
  );

  const uploadableOrders = (ordersData?.items ?? []).filter(
    (o) => o.status === "completed" || o.status === "in_progress"
  );

  const reset = () => {
    setOrderId("");
    setFile(null);
    setNotes("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = async () => {
    if (!orderId) {
      toast.error("Please select a test order");
      return;
    }
    if (!file && !notes.trim()) {
      toast.error("Attach a result file or enter result notes");
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("labOrderId", orderId);
      if (file) fd.append("file", file);
      if (notes.trim()) {
        fd.append("resultData", JSON.stringify({ notes: notes.trim() }));
      }
      await labService.uploadResult(fd);
      toast.success("Result uploaded and patient notified");
      reset();
      onSuccess();
      onClose();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Upload failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-secondary" />
            Upload Lab Result
          </DialogTitle>
          <DialogDescription>
            Select the test order, attach the result file (PDF / image), and save.
            The patient and ordering doctor will be notified immediately.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {/* Order selector */}
          <div className="space-y-1.5">
            <Label>Test Order <span className="text-destructive">*</span></Label>
            <Select value={orderId} onValueChange={setOrderId}>
              <SelectTrigger>
                <SelectValue placeholder="Select an order…" />
              </SelectTrigger>
              <SelectContent>
                {uploadableOrders.length === 0 ? (
                  <SelectItem value="__none" disabled>
                    No orders ready for upload
                  </SelectItem>
                ) : (
                  uploadableOrders.map((o) => (
                    <SelectItem key={o._id} value={o._id}>
                      {o.testName}
                      {typeof o.patientId === "object" && o.patientId
                        ? ` — ${o.patientId.name}`
                        : ""}{" "}
                      <span className="text-muted-foreground text-xs">
                        #{o._id.slice(-6).toUpperCase()}
                      </span>
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          {/* File upload */}
          <div className="space-y-1.5">
            <Label>Result File (PDF / image)</Label>
            <div
              className="flex cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed border-border p-3 hover:border-primary/50 transition-colors"
              onClick={() => fileRef.current?.click()}
            >
              {file ? (
                <>
                  <FileText className="h-4 w-4 shrink-0 text-primary" />
                  <span className="flex-1 truncate text-sm">{file.name}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFile(null);
                      if (fileRef.current) fileRef.current.value = "";
                    }}
                  >
                    <X className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                  </button>
                </>
              ) : (
                <>
                  <Paperclip className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    Click to attach file (PDF, PNG, JPEG — max 10 MB)
                  </span>
                </>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,image/png,image/jpeg,image/jpg,image/webp"
              className="sr-only"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label>Result Notes / Remarks</Label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Enter any observations or notes…"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={handleClose} disabled={submitting}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Uploading…" : "Upload Result"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function LabResults() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [sending, setSending] = useState<string | null>(null);

  const params: Record<string, unknown> = { page, limit: 20 };
  if (statusFilter !== "all") params.status = statusFilter;

  const { data, loading, error, refetch } = useApi<ListResponse<LabResult>>(
    () => labService.listResults(params),
    [page, statusFilter]
  );

  const handleSendToDoctor = async (resultId: string) => {
    setSending(resultId);
    try {
      await labService.sendToDoctor(resultId);
      toast.success("Result sent to doctor");
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to send result"));
    } finally {
      setSending(null);
    }
  };

  const columns: Column<LabResult>[] = [
    {
      key: "id",
      header: "Result ID",
      render: (r) => (
        <span className="font-mono text-xs text-muted-foreground">
          #{r._id.slice(-8).toUpperCase()}
        </span>
      ),
    },
    {
      key: "test",
      header: "Test",
      render: (r) => <span className="font-medium text-sm">{testName(r)}</span>,
    },
    {
      key: "patient",
      header: "Patient",
      render: (r) => <span className="text-sm">{patientLabel(r)}</span>,
    },
    {
      key: "file",
      header: "File",
      render: (r) =>
        r.resultFileUrl ? (
          <a
            href={`${API_BASE.replace("/api", "")}${r.resultFileUrl}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <FileText className="h-3.5 w-3.5" />
            View
          </a>
        ) : (
          <span className="text-xs text-muted-foreground">Notes only</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <ResultStatusBadge status={r.status} />,
    },
    {
      key: "verified",
      header: "Verified",
      render: (r) => (
        <span className="text-xs text-muted-foreground">
          {r.verifiedAt ? new Date(r.verifiedAt).toLocaleDateString() : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (r) =>
        r.status === "verified" ? (
          <Button
            size="sm"
            variant="outline"
            disabled={sending === r._id}
            onClick={() => handleSendToDoctor(r._id)}
          >
            <Send className="mr-1.5 h-3.5 w-3.5" />
            Send to Doctor
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground capitalize">
            {r.status.replace("_", " ")}
          </span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lab Results"
        description="Upload verified results and dispatch them to the ordering doctor."
        actions={
          <Button onClick={() => setUploadOpen(true)}>
            <Upload className="mr-2 h-4 w-4" />
            Upload Result
          </Button>
        }
      />

      {/* Filter bar */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-muted-foreground">Filter:</span>
          {["all", "pending", "verified", "sent_to_doctor", "reviewed"].map((s) => (
            <button
              key={s}
              onClick={() => { setStatusFilter(s); setPage(1); }}
              className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors ${
                statusFilter === s
                  ? "border-primary bg-primary text-white"
                  : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }`}
            >
              {s === "all" ? "All" : s.replace(/_/g, " ")}
            </button>
          ))}
        </div>
      </Card>

      {/* Table */}
      <Card className="p-5">
        {loading ? (
          <SectionLoader lines={5} />
        ) : error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No results found"
            description="Upload your first result using the button above."
          />
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                {data.total} result{data.total !== 1 ? "s" : ""} total
              </p>
            </div>
            <DataTable columns={columns} data={data.items} empty="No results." />

            {data.pages > 1 && (
              <div className="mt-4 flex items-center justify-between gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </Button>
                <span className="text-xs text-muted-foreground">
                  Page {page} of {data.pages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </>
        )}
      </Card>

      <UploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSuccess={refetch}
      />
    </div>
  );
}
