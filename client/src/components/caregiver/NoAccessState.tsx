import { ShieldCheck, Info, CalendarClock, ShieldOff } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { CaregiverAccessState } from "@/hooks/useCaregiverGuard";

interface Props {
  state?: CaregiverAccessState;
  onRefetch?: () => void;
}

export function NoAccessState({ state = "no_access", onRefetch }: Props) {
  if (state === "expired") {
    return (
      <Card className="border-amber-200 bg-amber-50/50 dark:bg-amber-900/5 p-8 flex flex-col items-center text-center gap-4">
        <div className="rounded-full bg-amber-100 p-4">
          <CalendarClock className="h-8 w-8 text-amber-600" />
        </div>
        <div>
          <p className="font-semibold text-lg">Your access consent has expired</p>
          <p className="text-sm text-muted-foreground mt-1 max-w-sm">
            Your permission to view this patient's information has expired. Ask the patient to
            extend your access from their Consents page.
          </p>
        </div>
        {onRefetch && (
          <Button variant="outline" size="sm" onClick={onRefetch}>
            Check again
          </Button>
        )}
      </Card>
    );
  }

  if (state === "revoked") {
    return (
      <Card className="border-red-200 bg-red-50/50 dark:bg-red-900/5 p-8 flex flex-col items-center text-center gap-4">
        <div className="rounded-full bg-red-100 p-4">
          <ShieldOff className="h-8 w-8 text-red-600" />
        </div>
        <div>
          <p className="font-semibold text-lg">Access revoked</p>
          <p className="text-sm text-muted-foreground mt-1 max-w-sm">
            The patient has revoked your caregiver access. All linked reminders have been stopped.
            Contact the patient if you believe this is an error.
          </p>
        </div>
        {onRefetch && (
          <Button variant="outline" size="sm" onClick={onRefetch}>
            Check again
          </Button>
        )}
      </Card>
    );
  }

  // Default: no_access (not yet linked to a patient)
  return (
    <Card className="border-dashed p-8 flex flex-col items-center text-center gap-4">
      <div className="rounded-full bg-secondary/10 p-4">
        <ShieldCheck className="h-8 w-8 text-secondary" />
      </div>
      <div>
        <p className="font-semibold text-lg">No patient linked yet</p>
        <p className="text-sm text-muted-foreground mt-1 max-w-sm">
          You need a patient to grant you access first. Ask the patient to open their
          <strong> Consents</strong> page and invite you as a caregiver.
        </p>
      </div>
      <div className="rounded-lg bg-muted/50 px-4 py-3 text-left w-full max-w-sm">
        <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mb-1">
          <Info className="h-3.5 w-3.5" /> How it works
        </p>
        <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
          <li>Patient logs in and opens <strong>Consents</strong></li>
          <li>They click <strong>Invite Caregiver</strong> and enter your email</li>
          <li>Select which fields you can access and set an expiry date</li>
          <li>Refresh this page — your data will appear automatically</li>
        </ol>
      </div>
      {onRefetch && (
        <Button variant="outline" size="sm" onClick={onRefetch}>
          I've been invited — check now
        </Button>
      )}
    </Card>
  );
}
