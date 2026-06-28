import type { ImpactFinding, PolicyDecision, RuleAtom } from "@/lib/types";

export function mapPolicyImpact(ruleAtoms: RuleAtom[], decisions: PolicyDecision[]): ImpactFinding[] {
  return ruleAtoms.map((rule, index) => {
    const decision = decisions.find((item) => item.matchedRuleAtomIds.includes(rule.id));
    return {
      id: `impact-${rule.id}`,
      sourceRuleAtomId: rule.id,
      impactedAsset:
        rule.domain === "hotel"
          ? "knowledge_base"
          : rule.domain === "disruption"
            ? "expense_rule"
            : rule.domain === "airport"
              ? "customer_service"
              : rule.domain === "invoice" || rule.domain === "reimbursement" || rule.domain === "international" || rule.domain === "fee"
                ? "expense_rule"
                : "approval_policy",
      impactText:
        decision?.explanation ??
        `规则 ${rule.id} 需要同步到企业差旅政策、客服话术和智能客服回归测试。`,
      severity: rule.riskLevel,
      owner: decision?.reviewerRole ?? (index % 2 === 0 ? "差旅管理员" : "财务审核")
    };
  });
}

export function evaluateDecisionStatus(rule: RuleAtom) {
  if (rule.riskLevel === "critical") return "needs_review" as const;
  if (rule.riskLevel === "high") return "conditional" as const;
  return "approved" as const;
}
