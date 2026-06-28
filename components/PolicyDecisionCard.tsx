import type { PolicyDecision } from "@/lib/types";
import { RiskBadge } from "./shared";

const statusLabel: Record<PolicyDecision["status"], string> = {
  approved: "可通过",
  conditional: "条件通过",
  rejected: "不通过",
  needs_review: "需要确认"
};

export function PolicyDecisionCard({ decision }: { decision: PolicyDecision }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white/75 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-500">{statusLabel[decision.status]}</p>
          <h3 className="mt-1 text-lg font-semibold">{decision.title}</h3>
        </div>
        <RiskBadge risk={decision.riskLevel} />
      </div>
      <p className="mt-3 leading-7 text-slate-650">{decision.explanation}</p>
      <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm font-medium text-amber-800">
        确认人：{decision.humanReviewRequired ? decision.reviewerRole : "无需额外确认"}
      </div>
    </article>
  );
}
