import type { KnowledgeRule, RiskLevel, RuleAtom, SourceQualityFinding, SourceRegistryItem } from "@/lib/types";

const officialTypes = new Set(["official", "government", "airport", "airline", "hotel_group", "policy"]);

function severityFromRisk(risk: RiskLevel): RiskLevel {
  if (risk === "critical" || risk === "high") return risk;
  return "medium";
}

function isPast(dateValue: string | null | undefined, now = new Date()) {
  if (!dateValue) return false;
  const parsed = new Date(`${dateValue}T23:59:59+08:00`);
  return Number.isFinite(parsed.getTime()) && parsed.getTime() < now.getTime();
}

export function analyzeRuleSourceQuality(
  rules: Array<RuleAtom | KnowledgeRule>,
  sources: SourceRegistryItem[],
  now = new Date()
): SourceQualityFinding[] {
  const sourceMap = new Map(sources.map((source) => [source.id, source]));
  const findings: SourceQualityFinding[] = [];

  for (const rule of rules) {
    const linkedSources = rule.sourceIds.map((id) => sourceMap.get(id)).filter(Boolean) as SourceRegistryItem[];
    const missing = rule.sourceIds.filter((id) => !sourceMap.has(id));
    if (missing.length) {
      findings.push({
        id: `missing-${rule.id}`,
        type: "missing_source",
        severity: "critical",
        target: rule.title ?? rule.id,
        message: `规则引用了不存在的来源：${missing.join("、")}。`,
        sourceIds: missing
      });
    }

    const needsOfficial = rule.riskLevel === "high" || rule.riskLevel === "critical" || rule.humanReviewRequired;
    if (needsOfficial && linkedSources.length && !linkedSources.some((source) => officialTypes.has(source.sourceType))) {
      findings.push({
        id: `official-${rule.id}`,
        type: "missing_official_source",
        severity: severityFromRisk(rule.riskLevel),
        target: rule.title ?? rule.id,
        message: "高风险或需人工复核规则缺少官方/政府/机场/航司/酒店集团来源，不得自动通过。",
        sourceIds: rule.sourceIds
      });
    }

    if (rule.expiryDate && isPast(rule.expiryDate, now)) {
      findings.push({
        id: `expired-${rule.id}`,
        type: "expired_rule",
        severity: "high",
        target: rule.title ?? rule.id,
        message: `规则已过有效期 ${rule.expiryDate}，只能作为历史样本或字段模板。`,
        sourceIds: rule.sourceIds
      });
    }

    if (rule.needsLiveApi || rule.coverageStatus === "needs_live_api") {
      findings.push({
        id: `live-${rule.id}`,
        type: "needs_live_api",
        severity: severityFromRisk(rule.riskLevel),
        target: rule.title ?? rule.id,
        message: "该规则依赖实时航司/机场/库存/发票/汇率查询，静态知识库不能自动判定。",
        sourceIds: rule.sourceIds
      });
    }

    if (rule.confidence < 0.65) {
      findings.push({
        id: `confidence-${rule.id}`,
        type: "low_confidence",
        severity: "high",
        target: rule.title ?? rule.id,
        message: `规则置信度 ${Math.round(rule.confidence * 100)}%，必须人工确认。`,
        sourceIds: rule.sourceIds
      });
    }

    if (linkedSources.some((source) => source.sourceType === "policy_template")) {
      findings.push({
        id: `template-${rule.id}`,
        type: "policy_template",
        severity: "medium",
        target: rule.title ?? rule.id,
        message: "该规则引用政策模板来源，代表企业内控配置建议，不是统一法规。",
        sourceIds: linkedSources.filter((source) => source.sourceType === "policy_template").map((source) => source.id)
      });
    }
  }

  return findings;
}

export function assertAllSourceIdsResolve(rules: Array<RuleAtom | KnowledgeRule>, sources: SourceRegistryItem[]) {
  const sourceIds = new Set(sources.map((source) => source.id));
  return rules.flatMap((rule) => rule.sourceIds.filter((sourceId) => !sourceIds.has(sourceId)));
}
