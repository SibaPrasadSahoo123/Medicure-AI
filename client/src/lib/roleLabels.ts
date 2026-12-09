import type { Role } from "@/types";
import { ROLE_LABELS } from "@/data/demo";

export function ROLE_LABELS_LABEL(role: Role): string {
  return ROLE_LABELS[role];
}
