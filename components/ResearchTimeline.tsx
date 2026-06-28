import { CheckCircle2, Clock3, Loader2, RadioTower } from "lucide-react";
import type { TimelineStep } from "@/lib/types";

const icon = {
  pending: Clock3,
  running: Loader2,
  success: CheckCircle2,
  fallback: RadioTower
};

export function ResearchTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <div className="grid gap-3">
      {steps.map((step, index) => {
        const Icon = icon[step.status];
        return (
          <div key={step.id} className="flex gap-4 rounded-lg border border-slate-200 bg-white/70 p-4">
            <div className="flex flex-col items-center">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-ink text-white">
                <Icon size={18} className={step.status === "running" ? "animate-spin" : ""} />
              </span>
              {index < steps.length - 1 ? <span className="mt-2 h-8 w-px bg-slate-200" /> : null}
            </div>
            <div>
              <h3 className="font-semibold">{step.label}</h3>
              <p className="mt-1 leading-6 text-slate-600">{step.detail}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
