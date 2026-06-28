import sample from "@/data/mock/sample_assessment_result.json";
import { runOpenAiNextJson } from "@/lib/llm/openaiNextClient";
import { buildKnowledgeAssistantAnswer, type AssistantAnswer } from "@/lib/orchestrator/knowledgeAssistantFallback";
import type { AssessmentResult, RiskLevel } from "@/lib/types";

export const runtime = "nodejs";

const validRiskLevels: RiskLevel[] = ["low", "medium", "high", "critical", "unknown"];

function asStringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function compactAssessment(result: AssessmentResult) {
  return {
    employeeTrip: result.employeeTrip,
    cabinMapping: result.cabinMapping,
    policyDecisions: result.policyDecisions.map((decision) => ({
      id: decision.id,
      title: decision.title,
      status: decision.status,
      explanation: decision.explanation,
      matchedRuleAtomIds: decision.matchedRuleAtomIds,
      evidenceCardIds: decision.evidenceCardIds,
      requiredActions: decision.requiredActions,
      reviewerRole: decision.reviewerRole,
      riskLevel: decision.riskLevel
    })),
    expenseEvidencePack: result.expenseEvidencePack,
    ruleAtoms: result.ruleAtoms.slice(0, 30).map((rule) => ({
      id: rule.id,
      domain: rule.domain,
      title: rule.title,
      ruleText: rule.ruleText,
      conditions: rule.conditions,
      exceptions: rule.exceptions,
      requiredDocuments: rule.requiredDocuments,
      confidence: rule.confidence,
      riskLevel: rule.riskLevel,
      humanReviewRequired: rule.humanReviewRequired
    })),
    evidenceCards: result.evidenceCards.slice(0, 30).map((evidence) => ({
      id: evidence.id,
      title: evidence.title,
      claim: evidence.claim,
      excerpt: evidence.excerpt,
      url: evidence.url,
      confidence: evidence.confidence,
      riskLevel: evidence.riskLevel
    })),
    knowledgePatches: result.knowledgePatches.map((patch) => ({
      id: patch.id,
      title: patch.title,
      targetSystem: patch.targetSystem,
      before: patch.before,
      after: patch.after,
      linkedRuleAtomIds: patch.linkedRuleAtomIds,
      releaseBlocked: patch.releaseBlocked
    })),
    regressionTests: result.regressionTests.map((test) => ({
      id: test.id,
      question: test.question,
      blockRelease: test.blockRelease,
      linkedRuleAtomIds: test.linkedRuleAtomIds
    })),
    releasePack: result.releasePack
  };
}

function normalizeAssistantAnswer(value: Partial<AssistantAnswer>, fallback: AssistantAnswer, result: AssessmentResult): AssistantAnswer {
  const knownRules = new Set(result.ruleAtoms.map((rule) => rule.id));
  const knownEvidence = new Set(result.evidenceCards.map((evidence) => evidence.id));
  const ruleIds = asStringArray(value.ruleIds).filter((id) => knownRules.has(id));
  const evidenceIds = asStringArray(value.evidenceIds).filter((id) => knownEvidence.has(id));
  const nextSteps = asStringArray(value.nextSteps);
  const confidence = typeof value.confidence === "number" ? Math.max(0, Math.min(1, value.confidence)) : fallback.confidence;

  return {
    title: typeof value.title === "string" && value.title.trim() ? value.title : fallback.title,
    answer: typeof value.answer === "string" && value.answer.trim() ? value.answer : fallback.answer,
    ruleIds: ruleIds.length ? ruleIds : fallback.ruleIds,
    evidenceIds: evidenceIds.length ? evidenceIds : fallback.evidenceIds,
    reviewerRole: typeof value.reviewerRole === "string" && value.reviewerRole.trim() ? value.reviewerRole : fallback.reviewerRole,
    risk: validRiskLevels.includes(value.risk as RiskLevel) ? (value.risk as RiskLevel) : fallback.risk,
    nextSteps: nextSteps.length ? nextSteps : fallback.nextSteps,
    confidence
  };
}

function assessmentFromBody(value: unknown): AssessmentResult {
  if (value && typeof value === "object" && "employeeTrip" in value && "policyDecisions" in value) {
    return value as AssessmentResult;
  }
  return sample as AssessmentResult;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const result = assessmentFromBody(body.result);
    const question = typeof body.question === "string" && body.question.trim() ? body.question : "当前舱位能报销吗？";
    const fallback = buildKnowledgeAssistantAnswer(question, result);
    const llm = await runOpenAiNextJson<Partial<AssistantAnswer>>({
      fallback,
      instructions:
        "你是企业商旅规则知识库问答助手。使用 GPT 5.4 mini 基于给定核验上下文回答行政/财务问题。必须引用已有 ruleIds 和 evidenceIds；不能编造未提供的来源、政策、实时票规、房态、汇率或公告有效期。无法确认时设置 high/critical/unknown 风险，并给出负责人确认动作。",
      input: JSON.stringify({
        expectedShape: {
          title: "string",
          answer: "string",
          ruleIds: ["string"],
          evidenceIds: ["string"],
          reviewerRole: "string",
          risk: "low | medium | high | critical | unknown",
          nextSteps: ["string"],
          confidence: "number between 0 and 1"
        },
        question,
        assessment: compactAssessment(result)
      }),
      timeoutMs: 45000,
      retries: 1
    });
    return Response.json({
      mode: llm.fallbackActive ? "mock" : "live",
      fallbackActive: llm.fallbackActive,
      fallbackReason: llm.fallbackReason,
      answer: normalizeAssistantAnswer(llm.data, fallback, result)
    });
  } catch (error) {
    const result = sample as AssessmentResult;
    return Response.json(
      {
        mode: "mock",
        fallbackActive: true,
        fallbackReason: error instanceof Error ? error.message : "knowledge chat failed",
        answer: buildKnowledgeAssistantAnswer("当前舱位能报销吗？", result)
      },
      { status: 200 }
    );
  }
}
