import { useState } from "react";
import { Building2, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { hospitalsService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import type { Hospital } from "@/types";

const statusVariant = (s: Hospital["status"]) =>
  s === "approved" ? "success" : s === "pending" ? "warning" : s === "rejected" ? "danger" : "secondary";

export default function Hospitals() {
  const [acting, setActing] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const { data, loading, error, refetch } = useApi(() => hospitalsService.list({ limit: 100 }), []);

  const act = async (id: string, fn: () => Promise<unknown>, msg: string) => {
    setActing(id);
    try { await fn(); toast.success(msg); refetch(); }
    catch (e) { toast.error(apiErrorMessage(e, "Action failed")); }
    finally { setActing(null); }
  };

  if (loading) return <div className="space-y-6"><PageHeader title="Hospitals" /><SectionLoader lines={4} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const hospitals = (data?.items ?? []).filter(h => filter === "all" || h.status === filter);

  return (
    <div className="space-y-6">
      <PageHeader title="Hospitals" description="Manage all hospital registrations on the platform." />
      <div className="flex gap-2">
        {(["all", "pending", "approved", "rejected"] as const).map(f => (
          <Button key={f} size="sm" variant={filter === f ? "default" : "outline"}
            onClick={() => setFilter(f)} className="capitalize">{f}</Button>
        ))}
      </div>
      {hospitals.length === 0
        ? <EmptyState icon={Building2} title="No hospitals" description="No hospitals match this filter." />
        : <div className="space-y-3">
            {hospitals.map(h => (
              <Card key={h._id} className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold">{h.name}</p>
                      <Badge variant={statusVariant(h.status)} className="capitalize">{h.status}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {[h.address?.city, h.address?.state].filter(Boolean).join(", ") || "No address"}
                      {h.contact?.phone ? ` · ${h.contact.phone}` : ""}
                    </p>
                  </div>
                  {h.status === "pending" && (
                    <div className="flex gap-2 shrink-0">
                      <Button size="sm" disabled={acting === h._id}
                        onClick={() => act(h._id, () => hospitalsService.approve(h._id), "Hospital approved")}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button size="sm" variant="outline" disabled={acting === h._id}
                        onClick={() => act(h._id, () => hospitalsService.reject(h._id), "Hospital rejected")}>
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>}
    </div>
  );
}
