import clsx from "clsx";
import type { RiskLevel } from "@/lib/types";

const riskLabel: Record<RiskLevel, string> = {
  low: "低风险",
  medium: "中风险",
  high: "高风险",
  critical: "阻断风险",
  unknown: "证据不足"
};

const riskClass: Record<RiskLevel, string> = {
  low: "border-emerald-200 bg-emerald-50 text-emerald-700",
  medium: "border-amber-200 bg-amber-50 text-amber-700",
  high: "border-orange-200 bg-orange-50 text-orange-700",
  critical: "border-rose-200 bg-rose-50 text-rose-700",
  unknown: "border-slate-200 bg-slate-50 text-slate-600"
};

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  return (
    <span className={clsx("rounded-lg border px-3 py-1 text-sm font-semibold", riskClass[risk])}>
      {riskLabel[risk]}
    </span>
  );
}

export function Panel({
  eyebrow,
  title,
  children,
  action
}: {
  eyebrow?: string;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="glass rounded-lg p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          {eyebrow ? <p className="text-sm font-semibold uppercase tracking-wide text-sky-700">{eyebrow}</p> : null}
          <h2 className="mt-1 text-2xl font-semibold text-ink">{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
