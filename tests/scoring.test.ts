import { describe, expect, it } from "vitest";
import sample from "@/data/mock/sample_assessment_result.json";
import { humanReviewCount, scoreRuleAtom, shouldBlockRelease } from "@/lib/scoring";
import type { AssessmentResult } from "@/lib/types";

describe("scoring", () => {
  const result = sample as AssessmentResult;

  it("scores human-review rules above their base risk", () => {
    expect(scoreRuleAtom(result.ruleAtoms[0])).toBeGreaterThan(45);
  });

  it("blocks release when regression tests block or critical review is present", () => {
    expect(shouldBlockRelease(result.regressionTests, result.policyDecisions)).toBe(true);
  });

  it("counts human review queue decisions", () => {
    expect(humanReviewCount(result.policyDecisions)).toBe(3);
  });
});
