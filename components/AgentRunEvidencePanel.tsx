import type { AssessmentResult } from "@/lib/types";
import { Panel } from "./shared";

export function AgentRunEvidencePanel({ result }: { result: AssessmentResult }) {
  const trace = result.agentRun;
  if (!trace) return null;
  return (
    <Panel
      title="技术详情：小宿调用记录"
      action={
        <span className={`rounded-lg px-3 py-2 text-sm font-semibold ${trace.releaseGateStatus === "blocked" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
          发布状态：{trace.releaseGateStatus === "blocked" ? "需先处理" : "可进入确认"}
        </span>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[.9fr_1.1fr]">
        <div className="grid gap-3 md:grid-cols-2">
          {[
            ["运行模式", trace.mode === "live" ? "实时接口" : "规则库核验"],
            ["规则库结果", trace.fallbackActive ? "已采用" : "未采用"],
            ["研究方式", trace.agentPreset],
            ["规则判断", trace.decisionEngineStatus === "needs_review" ? "需要确认" : "已完成"],
            ["证据资料", `${trace.evidenceCardCount} 份`],
            ["规则条目", `${trace.ruleAtomCount} 条`]
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border border-slate-200 bg-white/80 p-3">
              <p className="text-sm text-slate-500">{label}</p>
              <p className="mt-1 font-semibold text-ink">{value}</p>
            </div>
          ))}
        </div>
        <div className="rounded-lg border border-slate-200 bg-white/80 p-4">
          <div className="grid gap-2 text-sm leading-6 text-slate-650">
            <p><span className="font-semibold text-ink">Session：</span>{trace.sessionId}</p>
            <p><span className="font-semibold text-ink">Memory：</span>{JSON.stringify(trace.memory)}</p>
            <p><span className="font-semibold text-ink">用户问题：</span>{trace.inputQuestion}</p>
            <p><span className="font-semibold text-ink">上传材料：</span>{trace.uploadedDocuments.join("、")}</p>
            {trace.fallbackActive ? <p><span className="font-semibold text-amber-800">规则库说明：</span>{trace.fallbackReason}</p> : null}
          </div>
          <div className="mt-4">
            <p className="mb-2 text-sm font-semibold text-slate-700">本次外部查询</p>
            <div className="grid gap-2">
              {trace.searchQueries.map((query) => (
                <div key={query} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  {query}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Panel>
  );
}
