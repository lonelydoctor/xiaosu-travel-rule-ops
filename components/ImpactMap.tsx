import type { ImpactFinding } from "@/lib/types";
import { Panel, RiskBadge } from "./shared";

const assetLabel: Record<ImpactFinding["impactedAsset"], string> = {
  approval_policy: "审批政策",
  expense_rule: "报销规则",
  customer_service: "客服话术",
  knowledge_base: "知识库",
  ai_regression: "智能客服回归测试"
};

export function ImpactMap({ findings }: { findings: ImpactFinding[] }) {
  return (
    <Panel title="外部规则到内部资产影响地图">
      <div className="grid gap-4 md:grid-cols-3">
        {findings.map((finding) => (
          <div key={finding.id} className="rounded-lg border border-slate-200 bg-white/75 p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold">{assetLabel[finding.impactedAsset]}</h3>
              <RiskBadge risk={finding.severity} />
            </div>
            <p className="mt-3 leading-7 text-slate-650">{finding.impactText}</p>
            <p className="mt-3 text-sm font-semibold text-slate-500">负责人：{finding.owner}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}
