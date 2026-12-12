import { Badge } from "@/components/ui/badge";
import type {
  AppointmentStatus,
  ConsentStatus,
  DispensingStatus,
  LabStatus,
  PrescriptionStatus,
} from "@/types";

const APPT_BADGE: Record<AppointmentStatus, { label: string; variant: "default" | "secondary" | "success" | "warning" | "danger" }> = {
  pending: { label: "Pending", variant: "warning" },
  confirmed: { label: "Confirmed", variant: "default" },
  in_consultation: { label: "In Consultation", variant: "secondary" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "danger" },
  no_show: { label: "No Show", variant: "danger" },
};

const RX_BADGE: Record<PrescriptionStatus, { label: string; variant: "default" | "secondary" | "success" | "warning" | "danger" }> = {
  created: { label: "Created", variant: "warning" },
  approved: { label: "Approved", variant: "default" },
  dispensed: { label: "Dispensed", variant: "success" },
  partial: { label: "Partial", variant: "secondary" },
};

const LAB_BADGE: Record<LabStatus, { label: string; variant: "default" | "secondary" | "success" | "warning" | "danger" }> = {
  ordered: { label: "Ordered", variant: "warning" },
  received: { label: "Received", variant: "default" },
  in_progress: { label: "In Progress", variant: "secondary" },
  completed: { label: "Completed", variant: "default" },
  verified: { label: "Verified", variant: "success" },
};

const CONSENT_BADGE: Record<ConsentStatus, { label: string; variant: "default" | "secondary" | "success" | "warning" | "danger" }> = {
  active: { label: "Active", variant: "success" },
  revoked: { label: "Revoked", variant: "danger" },
  expired: { label: "Expired", variant: "secondary" },
};

const DISPENSING_BADGE: Record<DispensingStatus, { label: string; variant: "default" | "secondary" | "success" | "warning" | "danger" }> = {
  pending:              { label: "Pending",            variant: "warning" },
  processing:           { label: "Processing",         variant: "default" },
  partially_dispensed:  { label: "Partial",            variant: "secondary" },
  dispensed:            { label: "Dispensed",          variant: "success" },
  cancelled:            { label: "Cancelled",          variant: "danger" },
};

const INVOICE_STATUS_BADGE: Record<string, { label: string; variant: "default" | "secondary" | "success" | "warning" | "danger" }> = {
  pending:  { label: "Pending",  variant: "warning" },
  unpaid:   { label: "Pending",  variant: "warning" },   // legacy value → same display
  paid:     { label: "Paid",     variant: "success" },
  failed:   { label: "Failed",   variant: "danger" },
  refunded: { label: "Refunded", variant: "secondary" },
  cancelled: { label: "Cancelled", variant: "danger" },
};

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const v = APPT_BADGE[status];
  return <Badge variant={v.variant}>{v.label}</Badge>;
}

export function PrescriptionStatusBadge({ status }: { status: PrescriptionStatus }) {
  const v = RX_BADGE[status];
  return <Badge variant={v.variant}>{v.label}</Badge>;
}

export function LabStatusBadge({ status }: { status: LabStatus }) {
  const v = LAB_BADGE[status];
  return <Badge variant={v.variant}>{v.label}</Badge>;
}

export function ConsentStatusBadge({ status }: { status: ConsentStatus }) {
  const v = CONSENT_BADGE[status];
  return <Badge variant={v.variant}>{v.label}</Badge>;
}

export function DispensingStatusBadge({ status }: { status: DispensingStatus }) {
  const v = DISPENSING_BADGE[status] ?? { label: status, variant: "secondary" as const };
  return <Badge variant={v.variant}>{v.label}</Badge>;
}

export function InvoiceStatusBadge({ status }: { status: string }) {
  const v = INVOICE_STATUS_BADGE[status] ?? { label: status, variant: "secondary" as const };
  return <Badge variant={v.variant}>{v.label}</Badge>;
}
