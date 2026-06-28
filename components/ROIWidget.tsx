import type { ROIModel } from "@/lib/types";
import { Panel } from "./shared";

function money(value: number) {
  return `人民币 ${Math.round(value).toLocaleString("zh-CN")}`;
}

export function ROIWidget({ roi }: { roi: ROIModel }) {
  const rows = [
    [
      "客服问答节省",
      roi.saved_support_cost_annual,
      `${roi.monthly_travel_policy_questions.toLocaleString("zh-CN")} 次/月 × ${Math.round(roi.assisted_contact_ratio * 100)}% 转人工 × ${Math.round(roi.reduced_assisted_contacts_ratio * 100)}% 减少 × ${money(roi.avg_assisted_contact_cost_rmb)} × 12`
    ],
    [
      "报销返工节省",
      roi.saved_expense_rework_annual,
      `${roi.monthly_expense_claims.toLocaleString("zh-CN")} 单/月 × ${Math.round(roi.exception_claim_ratio * 100)}% 异常单 × ${Math.round(roi.reduced_rework_ratio * 100)}% 减少 × ${money(roi.avg_rework_cost_rmb)} × 12`
    ],
    [
      "知识运营节省",
      roi.saved_knowledge_ops_annual,
      `${roi.knowledge_ops_hours_per_month} 小时/月 × ${money(roi.avg_hourly_cost_rmb)} × 12`
    ]
  ];
  return (
    <Panel title="收益估算">
      <div className="grid gap-4 md:grid-cols-[1fr_1.3fr]">
        <div className="rounded-lg bg-ink p-5 text-white">
          <p className="text-sm text-white/70">预计年度节省</p>
          <p className="mt-3 text-4xl font-semibold">{money(roi.total_annual_savings)}</p>
          <p className="mt-4 text-white/75">基于客服、异常报销返工和知识库运营三类成本。</p>
        </div>
        <div className="grid gap-3">
          {rows.map(([label, value, formula]) => (
            <div key={label} className="rounded-lg border border-slate-200 bg-white/75 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{label}</span>
                <span className="text-lg font-semibold">{money(value as number)}</span>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-600">{formula}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white/70 p-3">
          <p className="text-sm text-slate-500">月差旅政策咨询量</p>
          <p className="mt-1 text-xl font-semibold">{roi.monthly_travel_policy_questions.toLocaleString("zh-CN")}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white/70 p-3">
          <p className="text-sm text-slate-500">月异常报销单量</p>
          <p className="mt-1 text-xl font-semibold">{Math.round(roi.monthly_expense_claims * roi.exception_claim_ratio).toLocaleString("zh-CN")}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white/70 p-3">
          <p className="text-sm text-slate-500">知识库运营节省工时</p>
          <p className="mt-1 text-xl font-semibold">{roi.knowledge_ops_hours_per_month} 小时/月</p>
        </div>
      </div>
      <ul className="mt-4 grid gap-2 text-sm text-slate-600">
        {roi.assumptions_explanation.map((item) => <li key={item}>- {item}</li>)}
      </ul>
    </Panel>
  );
}
