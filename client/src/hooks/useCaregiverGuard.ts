/**
 * Guards portal pages — detects NO_CAREGIVER_ACCESS (onboarding state),
 * CONSENT_EXPIRED, CONSENT_REVOKED vs generic errors.
 */
import { useApi } from "./useApi";
import { caregiversService } from "@/services/resources";

export type CaregiverAccessState =
  | "loading"
  | "no_access"      // no Caregiver record yet
  | "expired"        // consent expired
  | "revoked"        // consent revoked
  | "error"          // other error
  | "ok";

function classifyError(err: string | null): CaregiverAccessState {
  if (!err) return "ok";
  const e = err.toUpperCase();
  if (e.includes("NO_CAREGIVER_ACCESS") || e.includes("NOT FOUND")) return "no_access";
  if (e.includes("CONSENT_EXPIRED") || e.includes("EXPIRED"))       return "expired";
  if (e.includes("CONSENT_REVOKED") || e.includes("REVOKED"))       return "revoked";
  return "error";
}

export function useCaregiverGuard() {
  const { data, loading, error, refetch } = useApi(
    () => caregiversService.getPatientView(),
    []
  );

  const state: CaregiverAccessState = loading
    ? "loading"
    : error
    ? classifyError(error)
    : "ok";

  return {
    loading,
    state,
    noAccess:    state === "no_access",
    expired:     state === "expired",
    revoked:     state === "revoked",
    accessError: state === "error" ? error : null,
    patientView: data?.patientView ?? null,
    refetch,
  };
}
