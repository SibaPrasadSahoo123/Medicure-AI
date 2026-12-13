import { Badge } from "@/components/ui/badge";
import type {
  AppointmentStatus,
  ConsentStatus,
  DispensingStatus,
  PrescriptionStatus,
} from "@/types";

type BadgeVariant = "default" | "secondary" | "success" | "warning" | "danger";
const FALLBACK = (s: string): { label: string; variant: BadgeVariant } => ({
  label: s.replace(/_/g, " "),
  variant: "secondary",
});

const APPT_BADGE: Record<AppointmentStatus, { label: string; variant: BadgeVariant }> = {
  pending:         { label: "Pending",        variant: "warning"   },
  confirmed:       { label: "Confirmed",      variant: "default"   },
  in_consultation: { label: "In Consultation",variant: "secondary" },
  completed:       { label: "Completed",      variant: "success"   },
  cancelled:       { label: "Cancelled",      variant: "danger"    },
  no_show:         { label: "No Show",        variant: "danger"    },
};

const RX_BADGE: Record<PrescriptionStatus, { label: string; variant: BadgeVariant }> = {
  created:   { label: "Created",   variant: "warning"   },
  approved:  { label: "Approved",  variant: "default"   },
  dispensed: { label: "Dispensed", variant: "success"   },
  partial:   { label: "Partial",   variant: "secondary" },
};

// Covers both LabOrder statuses AND LabResult statuses
const LAB_BADGE: Record<string, { label: string; variant: BadgeVariant }> = {
  // LabOrder statuses
  ordered:        { label: "Ordered",        variant: "warning"   },
  received:       { label: "Received",       variant: "default"   },
  in_progress:    { label: "In Progress",    variant: "secondary" },
  completed:      { label: "Completed",      variant: "default"   },
  verified:       { label: "Verified",       variant: "success"   },
  // LabResult statuses
  pending:        { label: "Pending",        variant: "warning"   },
  sent_to_doctor: { label: "Sent to Doctor", variant: "secondary" },
  reviewed:       { label: "Reviewed",       variant: "success"   },
};

const CONSENT_BADGE: Record<ConsentStatus, { label: string; variant: BadgeVariant }> = {
  active:  { label: "Active",  variant: "success"   },
  revoked: { label: "Revoked", variant: "danger"    },
  expired: { label: "Expired", variant: "secondary" },
};

const DISPENSING_BADGE: Record<DispensingStatus, { label: string; variant: BadgeVariant }> = {
  pending:              { label: "Pending",            variant: "warning"   },
  processing:           { label: "Processing",         variant: "default"   },
  partially_dispensed:  { label: "Partial",            variant: "secondary" },
  dispensed:            { label: "Dispensed",          variant: "success"   },
  cancelled:            { label: "Cancelled",          variant: "danger"    },
};

const INVOICE_STATUS_BADGE: Record<string, { label: string; variant: BadgeVariant }> = {
  pending:   { label: "Pending",   variant: "warning"   },
  unpaid:    { label: "Pending",   variant: "warning"   }, // legacy
  paid:      { label: "Paid",      variant: "success"   },
  failed:    { label: "Failed",    variant: "danger"    },
  refunded:  { label: "Refunded",  variant: "secondary" },
  cancelled: { label: "Cancelled", variant: "danger"    },
};

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const v = APPT_BADGE[status] ?? FALLBACK(status);
  return <Badge variant={v.variant}>{v.label}</Badge>;
}

export function PrescriptionStatusBadge({ status }: { status: PrescriptionStatus }) {
  const v = RX_BADGE[status] ?? FALLBACK(status);
  return <Badge variant={v.variant}>{v.label}</Badge>;
}

export function LabStatusBadge({ status }: { status: string }) {
  const v = LAB_BADGE[status] ?? FALLBACK(status);
  return <Badge variant={v.variant}>{v.label}</Badge>;
}

export function ConsentStatusBadge({ status }: { status: ConsentStatus }) {
  const v = CONSENT_BADGE[status] ?? FALLBACK(status);
  return <Badge variant={v.variant}>{v.label}</Badge>;
}

export function DispensingStatusBadge({ status }: { status: DispensingStatus }) {
  const v = DISPENSING_BADGE[status] ?? FALLBACK(status);
  return <Badge variant={v.variant}>{v.label}</Badge>;
}

export function InvoiceStatusBadge({ status }: { status: string }) {
  const v = INVOICE_STATUS_BADGE[status] ?? FALLBACK(status);
  return <Badge variant={v.variant}>{v.label}</Badge>;
}
