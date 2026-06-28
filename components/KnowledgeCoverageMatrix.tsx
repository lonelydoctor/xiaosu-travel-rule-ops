import coverage from "@/data/knowledge/coverage_matrix.json";
import quality from "@/data/knowledge/agent_quality_checks.json";
import type { KnowledgeCoverageItem } from "@/lib/types";
import { Panel } from "./shared";

const statusClass: Record<string, string> = {
  complete: "bg-emerald-50 text-emerald-700 border-emerald-200",
  partial: "bg-amber-50 text-amber-700 border-amber-200",
  needs_live_api: "bg-sky-50 text-sky-700 border-sky-200",
  monitor_only: "bg-slate-50 text-slate-700 border-slate-200",
  missing: "bg-rose-50 text-rose-700 border-rose-200"
};

export function KnowledgeCoverageMatrix({ compact = false }: { compact?: boolean }) {
  const rows = coverage as KnowledgeCoverageItem[];
  const checks = quality as {
    capabilities: Array<{ id: string; title: string; description: string }>;
    sampleFindings: Array<{ id: string; type: string; message: string; severity: string }>;
  };

  return (
    <Panel title="知识覆盖矩阵" eyebrow="12 类规则域">
      <div className="grid gap-3 md:grid-cols-4">
        {checks.capabilities.map((capability) => (
          <div key={capability.id} className="rounded-lg border border-slate-200 bg-white/75 p-4">
            <p className="font-semibold text-ink">{capability.title}</p>
            <p className="mt-2 text-sm leading-6 text-slate-600">{capability.description}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-white/80">
        <div className="grid grid-cols-[1.2fr_.65fr_1fr_1fr] gap-0 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600">
          <span>知识域</span>
          <span>覆盖状态</span>
          <span>数据与逻辑</span>
          <span>剩余风险</span>
        </div>
        <div className={compact ? "max-h-[520px] overflow-auto" : ""}>
          {rows.map((row) => (
            <div key={row.id} className="grid grid-cols-[1.2fr_.65fr_1fr_1fr] gap-0 border-b border-slate-100 px-4 py-3 text-sm last:border-b-0">
              <div>
                <p className="font-semibold text-ink">{row.knowledgeDomain}</p>
                <p className="mt-1 text-xs text-slate-500">{row.ui.join(" / ")} · {row.tests[0]}</p>
              </div>
              <div>
                <span className={`inline-flex rounded-lg border px-2 py-1 text-xs font-semibold ${statusClass[row.coverageStatus]}`}>
                  {row.coverageStatus}
                </span>
              </div>
              <div className="text-slate-600">
                <p>{row.dataFiles.map((file) => file.replace("data/knowledge/", "")).join(" / ")}</p>
                <p className="mt-1 text-xs">{row.decisionLogic.join(" / ")}</p>
              </div>
              <p className="leading-6 text-slate-600">{row.remainingRisk}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {checks.sampleFindings.slice(0, compact ? 2 : 4).map((finding) => (
          <div key={finding.id} className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <p className="font-semibold">{finding.type}</p>
            <p className="mt-1 leading-6">{finding.message}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}
