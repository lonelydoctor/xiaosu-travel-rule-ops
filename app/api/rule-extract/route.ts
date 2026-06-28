import { extractRuleAtoms } from "@/lib/orchestrator/ruleAtomExtractor";
import { getFallbackAssessment } from "@/lib/fallback";
import { runXiaosuAgent } from "@/lib/xiaosu/agentClient";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const result = getFallbackAssessment("已采用规则库结果完成规则抽取");
    const evidenceCards = body?.evidenceCards ?? result.evidenceCards;
    const agent = await runXiaosuAgent({
      preset: "deep_research",
      sessionId: `rule-extract-${Date.now()}`,
      memory: {
        route: "/api/rule-extract",
        evidenceCardCount: evidenceCards.length
      },
      timeoutMs: 90000,
      messages: [
        {
          role: "user",
          content: `请基于以下证据抽取 RuleAtom JSON，只返回 {"ruleAtoms": [...]}。证据=${JSON.stringify(evidenceCards.slice(0, 8))}`
        }
      ]
    });
    return Response.json({
      ...result,
      mode: agent.fallbackActive ? "mock" : "live",
      fallbackActive: agent.fallbackActive,
      fallbackReason: agent.fallbackReason,
      evidenceCards,
      ruleAtoms: agent.fallbackActive ? extractRuleAtoms(evidenceCards) : agent.ruleAtoms
    });
  } catch (error) {
    return Response.json(getFallbackAssessment(error instanceof Error ? error.message : "rule extraction failed"));
  }
}
