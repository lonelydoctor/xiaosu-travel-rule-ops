import { AlertTriangle, CheckCircle2, ExternalLink } from "lucide-react";
import type { AssessmentResult, OffPlatformRemediationChecklist } from "@/lib/types";

function fallbackChecklist(result: AssessmentResult): OffPlatformRemediationChecklist {
  const shouldTrigger = /平台外|散订|满房|不可用|协议酒店/.test(result.agentRun?.inputQuestion ?? "");
  return {
    id: "fallback-off-platform",
    status: shouldTrigger ? "missing_evidence" : "not_needed",
    exceptionReason: shouldTrigger ? "协议酒店或企业平台不可订时的补救合规" : "当前服务单未触发平台外散订补救。",
    items: [
      { name: "平台/TMC 不可用证明", status: "missing", required: true },
      { name: "同日同商圈比价截图", status: "missing", required: true },
      { name: "事前或事后审批记录", status: "missing", required: true },
      { name: "订单、付款凭证和发票", status: "ready", required: true }
    ],
    nextAction: shouldTrigger ? "补齐不可用证明和比价截图后交差旅管理员确认。" : "无需补救。",
    ownerRole: "差旅管理员"
  };
}

const statusCopy: Record<OffPlatformRemediationChecklist["status"], string> = {
  not_needed: "未触发",
  missing_evidence: "待补证明",
  ready_for_review: "可确认"
};

export function OffPlatformRemediationPanel({ result }: { result: AssessmentResult }) {
  const checklist = result.offPlatformRemediation ?? fallbackChecklist(result);

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-orange-50 text-orange-700">
            <ExternalLink size={23} />
          </span>
          <div>
            <p className="text-sm font-bold text-orange-700">平台外散订补救</p>
            <h2 className="mt-1 text-2xl font-bold text-ink">平台外散订补救清单</h2>
            <p className="mt-2 max-w-3xl leading-7 text-slate-600">
              协议酒店满房、平台库存异常或临时出行时，系统给出可审计的补救材料清单。
            </p>
          </div>
        </div>
        <span className="rounded-full bg-orange-50 px-3 py-2 text-sm font-bold text-orange-700">{statusCopy[checklist.status]}</span>
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-[.8fr_1.2fr]">
        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <p className="text-sm font-bold text-slate-500">例外原因</p>
          <p className="mt-2 text-lg font-bold leading-7 text-ink">{checklist.exceptionReason}</p>
          <p className="mt-3 text-sm leading-6 text-slate-600">{checklist.nextAction}</p>
          <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm font-bold text-slate-600">负责人：{checklist.ownerRole}</p>
        </div>
        <div className="grid gap-2">
          {checklist.items.map((item) => (
            <div key={item.name} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white/82 p-4">
              <div className="flex items-start gap-3">
                {item.status === "ready" ? <CheckCircle2 className="mt-1 text-emerald-600" size={18} /> : <AlertTriangle className="mt-1 text-amber-600" size={18} />}
                <div>
                  <p className="font-bold text-ink">{item.name}</p>
                  <p className="mt-1 text-sm text-slate-500">{item.required ? "必需材料" : "建议材料"}</p>
                </div>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-bold ${item.status === "ready" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                {item.status === "ready" ? "已具备" : "待补"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
