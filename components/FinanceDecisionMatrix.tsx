import { AlertTriangle, CheckCircle2, ReceiptText } from "lucide-react";
import type { AssessmentResult, PolicyDecision } from "@/lib/types";
import { RiskBadge } from "./shared";

const statusCopy: Record<PolicyDecision["status"], string> = {
  approved: "可报销",
  conditional: "条件通过",
  needs_review: "需确认",
  rejected: "不建议报销"
};

export function FinanceDecisionMatrix({ result }: { result: AssessmentResult }) {
  const rows = result.policyDecisions.slice(0, 7);

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-slate-900 text-white">
          <ReceiptText size={23} />
        </span>
        <div>
          <p className="text-sm font-bold text-slate-600">费用行规则矩阵</p>
          <h2 className="mt-1 text-2xl font-bold text-ink">财务先看每一类费用的结论和下一步</h2>
          <p className="mt-2 max-w-3xl leading-7 text-slate-600">把机票、酒店、航变、打车和材料要求拆成可审核的费用行，减少口头沟通。</p>
        </div>
      </div>
      <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
        <div className="grid grid-cols-[1.1fr_.55fr_.6fr_1.25fr_.7fr] bg-slate-50 px-4 py-3 text-sm font-bold text-slate-500 max-lg:hidden">
          <span>核验项</span>
          <span>结论</span>
          <span>风险</span>
          <span>说明</span>
          <span>确认人</span>
        </div>
        <div className="divide-y divide-slate-200 bg-white/82">
          {rows.map((decision) => (
            <article key={decision.id} className="grid gap-3 px-4 py-4 lg:grid-cols-[1.1fr_.55fr_.6fr_1.25fr_.7fr] lg:items-center">
              <div className="flex items-start gap-3">
                {decision.status === "rejected" || decision.status === "needs_review" ? <AlertTriangle className="mt-1 text-amber-600" size={18} /> : <CheckCircle2 className="mt-1 text-emerald-600" size={18} />}
                <div>
                  <p className="font-bold text-ink">{decision.title}</p>
                  <p className="mt-1 text-xs text-slate-500">依据 {decision.evidenceCardIds.length} 份证据</p>
                </div>
              </div>
              <span className={`w-fit rounded-full px-3 py-1 text-sm font-bold ${
                decision.status === "rejected" ? "bg-rose-50 text-rose-700" : decision.status === "needs_review" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
              }`}
              >
                {statusCopy[decision.status]}
              </span>
              <RiskBadge risk={decision.riskLevel} />
              <p className="text-sm leading-6 text-slate-600">{decision.explanation}</p>
              <p className="text-sm font-bold text-slate-600">{decision.reviewerRole}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
