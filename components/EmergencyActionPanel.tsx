import { AlertTriangle, CheckCircle2, MessageSquareText, PhoneCall } from "lucide-react";
import type { AssessmentResult, DisruptionEmergencyPlan } from "@/lib/types";

function fallbackPlan(result: AssessmentResult): DisruptionEmergencyPlan {
  const required = result.expenseEvidencePack.required_documents.map((name, index) => ({
    name: name.replace(/^需补齐：?/, ""),
    status: name.startsWith("需补齐") ? "missing" as const : "ready" as const,
    whyNeeded: "用于证明航班异常责任、费用发生原因和报销真实性。"
  }));
  const hasMissing = required.some((item) => item.status === "missing");
  return {
    id: "fallback-emergency-plan",
    status: hasMissing ? "materials_missing" : "ready_for_review",
    reason: result.employeeTrip.disruptionReason ?? "航班异常场景",
    immediateActions: [
      {
        id: "contact-airline",
        title: "先走航司特殊处理入口",
        detail: "避免员工自行改签造成额外费用无法解释。",
        ownerRole: "员工",
        completed: false
      },
      {
        id: "collect-proof",
        title: "补齐责任归因材料",
        detail: "航延证明、特殊处理公告、改签记录需要一并保存。",
        ownerRole: "员工/财务",
        completed: !hasMissing
      }
    ],
    requiredDocuments: required,
    escalationTriggers: result.expenseEvidencePack.escalation_conditions,
    customerServiceScript: result.expenseEvidencePack.customer_service_script
  };
}

const statusCopy: Record<DisruptionEmergencyPlan["status"], { label: string; className: string }> = {
  not_triggered: { label: "未触发", className: "bg-slate-50 text-slate-600" },
  materials_missing: { label: "材料待补齐", className: "bg-amber-50 text-amber-700" },
  ready_for_review: { label: "可交财务确认", className: "bg-emerald-50 text-emerald-700" }
};

export function EmergencyActionPanel({ result }: { result: AssessmentResult }) {
  const plan = result.disruptionEmergencyPlan ?? fallbackPlan(result);
  const status = statusCopy[plan.status];

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-amber-50 text-amber-700">
            <PhoneCall size={23} />
          </span>
          <div>
            <p className="text-sm font-bold text-amber-700">航班异常应急助手</p>
            <h2 className="mt-1 text-2xl font-bold text-ink">取消、延误、空管时员工下一步怎么做</h2>
            <p className="mt-2 max-w-3xl leading-7 text-slate-600">
              系统把航司特殊处理、改签、延住和打车报销材料串成一张可执行清单。
            </p>
          </div>
        </div>
        <span className={`rounded-full px-3 py-2 text-sm font-bold ${status.className}`}>{status.label}</span>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[.9fr_1.1fr]">
        <div className="grid gap-3">
          {plan.immediateActions.map((action) => (
            <div key={action.id} className="rounded-xl border border-slate-200 bg-white/82 p-4">
              <div className="flex items-start gap-3">
                {action.completed ? <CheckCircle2 className="mt-1 text-emerald-600" size={18} /> : <AlertTriangle className="mt-1 text-amber-600" size={18} />}
                <div>
                  <p className="font-bold text-ink">{action.title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{action.detail}</p>
                  <p className="mt-2 text-xs font-bold text-slate-500">负责人：{action.ownerRole}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <p className="font-bold text-ink">报销材料清单</p>
          <div className="mt-3 grid gap-2">
            {plan.requiredDocuments.map((doc) => (
              <div key={doc.name} className={`rounded-lg border p-3 ${doc.status === "ready" ? "border-emerald-100 bg-emerald-50" : "border-amber-100 bg-amber-50"}`}>
                <div className="flex items-start justify-between gap-3">
                  <p className="font-bold text-ink">{doc.name}</p>
                  <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-bold ${doc.status === "ready" ? "bg-white text-emerald-700" : "bg-white text-amber-700"}`}>
                    {doc.status === "ready" ? "已上传" : "待补"}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-6 text-slate-600">{doc.whyNeeded}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-500">
              <MessageSquareText size={16} />
              客服答复口径
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-700">{plan.customerServiceScript}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
