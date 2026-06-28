import sample from "@/data/mock/sample_assessment_result.json";
import type { AssessmentResult, EvidenceCard, RuleAtom } from "./types";

export function getFallbackAssessment(reason = "小宿接口不可用，已切到备用数据"): AssessmentResult {
  return {
    ...(sample as AssessmentResult),
    mode: "mock",
    fallbackActive: true,
    fallbackReason: reason,
    timeline: (sample as AssessmentResult).timeline.map((step) =>
      step.id === "fallback" ? { ...step, status: "fallback", detail: reason } : step
    )
  };
}

export function getFallbackEvidence(reason = "检索接口不可用，已切到备用数据"): EvidenceCard[] {
  const assessment = getFallbackAssessment(reason);
  return assessment.evidenceCards;
}

export function getFallbackRules(reason = "深度研究接口不可用，已切到备用数据"): RuleAtom[] {
  const assessment = getFallbackAssessment(reason);
  return assessment.ruleAtoms;
}
