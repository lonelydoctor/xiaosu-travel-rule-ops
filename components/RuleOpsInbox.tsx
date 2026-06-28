import { Inbox, RefreshCw } from "lucide-react";
import type { AssessmentResult } from "@/lib/types";

export function RuleOpsInbox({ result }: { result: AssessmentResult }) {
  const items: Array<{
    id: string;
    title: string;
    detail: string;
    owner: string;
    status: "待确认" | "可更新";
  }> = [
    ...result.knowledgePatches.map((patch) => ({
      id: patch.id,
      title: patch.title,
      detail: patch.after,
      owner: patch.targetSystem,
      status: (patch.releaseBlocked ? "待确认" : "可更新") as "待确认" | "可更新"
    })),
    ...result.impactFindings.slice(0, 3).map((impact) => ({
      id: impact.id,
      title: impact.impactedAsset === "customer_service" ? "客服口径需更新" : impact.impactedAsset === "expense_rule" ? "报销规则需更新" : "内部规则需关注",
      detail: impact.impactText,
      owner: impact.owner,
      status: (impact.severity === "critical" || impact.severity === "high" ? "待确认" : "可更新") as "待确认" | "可更新"
    }))
  ];

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-purple-50 text-purple-700">
          <Inbox size={23} />
        </span>
        <div>
          <p className="text-sm font-bold text-purple-700">规则变更收件箱</p>
          <h2 className="mt-1 text-2xl font-bold text-ink">外部规则变化进入企业知识库前先排队</h2>
          <p className="mt-2 max-w-3xl leading-7 text-slate-600">行政、人力和客服负责人确认后，才会同步给客服话术和员工问答。</p>
        </div>
      </div>
      <div className="mt-5 grid gap-3">
        {items.slice(0, 6).map((item) => (
          <article key={item.id} className="rounded-xl border border-slate-200 bg-white/82 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <RefreshCw className="mt-1 text-purple-600" size={17} />
                <div>
                  <p className="font-bold text-ink">{item.title}</p>
                  <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-600">{item.detail}</p>
                </div>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${item.status === "可更新" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                {item.status}
              </span>
            </div>
            <p className="mt-3 text-xs font-bold text-slate-500">负责人/系统：{item.owner}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
