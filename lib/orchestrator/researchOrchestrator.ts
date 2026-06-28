import sample from "@/data/mock/sample_assessment_result.json";
import { searchXiaosu } from "@/lib/xiaosu/searchClient";
import { runXiaosuAgent } from "@/lib/xiaosu/agentClient";
import type { AssessmentResult, EvidenceCard, ResearchRunInput, RuleAtom } from "@/lib/types";
import { normalizeResearchInput, recomputeAssessment } from "./policyDecisionEngine";

function uniqueById<T extends { id: string }>(items: T[]) {
  return Array.from(new Map(items.map((item) => [item.id, item])).values());
}

export function buildResearchQueries(input?: ResearchRunInput): string[] {
  const base = sample as AssessmentResult;
  const normalized = normalizeResearchInput(base, input);
  const trip = normalized.employeeTrip;
  const documents = normalized.uploadedDocuments.map((doc) => (typeof doc === "string" ? doc : doc.name)).join(" ");
  const question = normalized.question;
  return [
    `${trip.airline} ${trip.flightNo} ${trip.fareClass} 舱 官方票价规则 物理舱位 退改签`,
    `${trip.hotelGroup} ${trip.hotelName} ${trip.toCity} 品牌定位 城市差标 ${trip.hotelPriceRmb} 元`,
    `${trip.toCity} ${trip.disruptionReason ?? "航班异常"} 航司特殊处理公告 航延证明`,
    `${question} 冲突证据 反例 企业差旅政策`,
    `${documents} 报销证据 材料清单 财务审核`
  ];
}

export async function runResearch(input?: ResearchRunInput): Promise<AssessmentResult> {
  const base = sample as AssessmentResult;
  const queries = buildResearchQueries(input);
  const normalized = normalizeResearchInput(base, input);
  const sessionId = `travelruleops-${normalized.employeeTrip.id}-${normalized.employeeTrip.fareClass}-${normalized.employeeTrip.hotelPriceRmb}`;
  const memory = {
    watchlist: base.watchTopic?.title,
    city: normalized.employeeTrip.toCity,
    fareClass: normalized.employeeTrip.fareClass,
    hotelPriceRmb: normalized.employeeTrip.hotelPriceRmb,
    uploadedDocuments: normalized.uploadedDocuments.map((doc) => (typeof doc === "string" ? doc : doc.name))
  };
  const startedAt = new Date().toISOString();
  const evidenceResults = await Promise.all(
    queries.map((query) => searchXiaosu({ query, sorting: "recency", retries: 1, timeoutMs: 12000 }))
  );
  const fallback = evidenceResults.find((result) => result.fallbackActive);
  const evidenceCards = uniqueById<EvidenceCard>(evidenceResults.flatMap((result) => result.evidenceCards));
  const agent = await runXiaosuAgent({
    preset: "deep_research",
    sessionId,
    memory,
    timeoutMs: 90000,
    messages: [
      {
        role: "user",
        content: `基于以下服务单和商旅证据抽取 RuleAtom JSON。服务单=${JSON.stringify(normalized)} 证据=${JSON.stringify(evidenceCards.slice(0, 8))}`
      }
    ]
  });
  const fallbackActive = Boolean(fallback || agent.fallbackActive);
  const fallbackReason = fallback?.fallbackReason ?? agent.fallbackReason ?? (fallbackActive ? base.fallbackReason : undefined);

  return recomputeAssessment(
    base,
    input,
    evidenceCards.length ? evidenceCards : base.evidenceCards,
    uniqueById<RuleAtom>(agent.ruleAtoms.length ? agent.ruleAtoms : base.ruleAtoms),
    {
      mode: fallbackActive ? "mock" : "live",
      fallbackActive,
      fallbackReason,
      searchQueries: queries,
      agentPreset: "deep_research",
      sessionId,
      memory,
      inputQuestion: normalized.question,
      uploadedDocuments: normalized.uploadedDocuments.map((doc) => (typeof doc === "string" ? doc : doc.name)),
      startedAt
    }
  );
}
