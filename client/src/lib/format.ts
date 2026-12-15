import { format, parseISO } from "date-fns";

/** A populated ref is either an object with .name or a bare id string. */
export function nameOf(ref: unknown): string {
  if (!ref) return "—";
  if (typeof ref === "string") {
    // If it looks like a Mongo ObjectId (24 hex chars) show a friendly label
    if (/^[0-9a-f]{24}$/i.test(ref)) return "Patient";
    return ref;
  }
  if (typeof ref === "object" && ref !== null) {
    const r = ref as { name?: string; email?: string };
    return r.name ?? r.email ?? "—";
  }
  return "—";
}

export function formatDate(iso?: string): string {
  if (!iso) return "—";
  try {
    return format(parseISO(iso), "MMM d, yyyy");
  } catch {
    return iso;
  }
}

export function formatDateTime(iso?: string): string {
  if (!iso) return "—";
  try {
    return format(parseISO(iso), "MMM d · HH:mm");
  } catch {
    return iso;
  }
}

export function money(n: number | undefined): string {
  if (n == null) return "—";
  return `₹${n.toLocaleString("en-IN")}`;
}
