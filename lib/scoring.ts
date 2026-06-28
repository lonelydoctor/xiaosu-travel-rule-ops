import type { PolicyDecision, RegressionTest, RiskLevel, RuleAtom } from "./types";

const riskScore: Record<RiskLevel, number> = {
  low: 10,
  medium: 45,
  high: 75,
  critical: 95,
  unknown: 60
};

export function scoreRuleAtom(rule: RuleAtom): number {
  return Math.min(100, riskScore[rule.riskLevel] + (rule.humanReviewRequired ? 10 : 0));
}

export function shouldBlockRelease(tests: RegressionTest[], decisions: PolicyDecision[]) {
  return (
    tests.some((test) => test.blockRelease || test.status === "failing") ||
    decisions.some((decision) => decision.riskLevel === "critical" && decision.humanReviewRequired)
  );
}

export function humanReviewCount(decisions: PolicyDecision[]) {
  return decisions.filter((decision) => decision.humanReviewRequired).length;
}
