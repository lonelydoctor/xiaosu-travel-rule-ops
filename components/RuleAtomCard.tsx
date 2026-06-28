import type { RuleAtom } from "@/lib/types";
import { RiskBadge } from "./shared";

const domainLabel: Record<RuleAtom["domain"], string> = {
  airline: "航司舱位",
  airport: "机场运行",
  fee: "机票费用",
  hotel: "酒店规则",
  disruption: "航班异常",
  invoice: "票据规则",
  reimbursement: "报销规则",
  ground_transport: "地面交通",
  international: "国际差旅",
  knowledge_base: "知识库"
};

const idPrefix: Record<RuleAtom["domain"], string> = {
  airline: "舱位规则",
  airport: "机场规则",
  fee: "费用规则",
  hotel: "酒店规则",
  disruption: "航变规则",
  invoice: "票据规则",
  reimbursement: "报销规则",
  ground_transport: "用车规则",
  international: "国际规则",
  knowledge_base: "知识库规则"
};

function displayRuleId(rule: RuleAtom) {
  const suffix = rule.id.split("-").at(-1) ?? rule.id;
  return `${idPrefix[rule.domain]}-${suffix}`;
}

export function RuleAtomCard({ rule }: { rule: RuleAtom }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white/75 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-indigo-700">{domainLabel[rule.domain]}</p>
          <h3 className="mt-1 text-lg font-semibold">{displayRuleId(rule)}</h3>
        </div>
        <RiskBadge risk={rule.riskLevel} />
      </div>
      <p className="mt-3 leading-7 text-slate-700">{rule.ruleText}</p>
      {rule.requiredDocuments?.length ? (
        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-700">
          材料：{rule.requiredDocuments.join(" / ")}
        </div>
      ) : null}
      <div className="mt-4 grid gap-2 text-sm text-slate-600 md:grid-cols-2">
        <span>生效：{rule.effectiveDate || "按来源/配置"}</span>
        <span>到期：{rule.expiryDate || "持续监控"}</span>
        <span>航司：{rule.applicableCarrier || "不限"}</span>
        <span>城市：{rule.applicableCity || "不限"}</span>
        <span>舱位：{rule.applicableFareClass || "不限"}</span>
        <span>确认：{rule.humanReviewRequired ? "需要负责人确认" : "可按规则通过"}</span>
      </div>
    </article>
  );
}
