import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface WorkflowStep {
  label: string;
  description: string;
  status: "complete" | "current" | "pending";
}

export function AiWorkflowStepper({ steps }: { steps: WorkflowStep[] }) {
  return (
    <div className="flex flex-col gap-0">
      {steps.map((step, i) => (
        <div key={i} className="flex gap-3">
          <div className="flex flex-col items-center">
            <div
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors",
                step.status === "complete"
                  ? "border-secondary bg-secondary text-white"
                  : step.status === "current"
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-muted text-muted-foreground"
              )}
            >
              {step.status === "complete" ? <Check className="h-3.5 w-3.5" /> : <span>{i + 1}</span>}
            </div>
            {i < steps.length - 1 && (
              <div
                className={cn(
                  "my-0.5 w-0.5 flex-1",
                  step.status === "complete" ? "bg-secondary" : "bg-border"
                )}
                style={{ minHeight: "1.5rem" }}
              />
            )}
          </div>
          <div className={cn("pb-4 pt-0.5", i === steps.length - 1 && "pb-0")}>
            <p
              className={cn(
                "text-sm font-semibold",
                step.status === "pending" ? "text-muted-foreground" : "text-foreground"
              )}
            >
              {step.label}
            </p>
            <p className="text-xs text-muted-foreground">{step.description}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
