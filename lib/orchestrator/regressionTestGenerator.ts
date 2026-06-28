import type { RegressionTest, RuleAtom } from "@/lib/types";

export function generateRegressionTests(ruleAtoms: RuleAtom[]): RegressionTest[] {
  return ruleAtoms.map((rule) => ({
    id: `rt-generated-${rule.id}`,
    question: `当 ${rule.ruleText.slice(0, 28)}... 时，智能客服应该如何回答？`,
    old_answer: "按旧知识库口径直接处理，无需额外证明。",
    expected_answer: `必须依据规则 ${rule.id}：${rule.ruleText}${rule.requiredDocuments?.length ? ` 需补充材料：${rule.requiredDocuments.join("、")}。` : ""}`,
    linkedRuleAtomIds: [rule.id],
    blockRelease: rule.humanReviewRequired || rule.riskLevel === "critical",
    status: "new",
    failureMode:
      rule.requiredDocuments?.length || rule.humanReviewRequired
        ? "missing_evidence"
        : rule.coverageStatus === "needs_live_api" || rule.needsLiveApi
          ? "hallucination"
          : "misanswer"
  }));
}
