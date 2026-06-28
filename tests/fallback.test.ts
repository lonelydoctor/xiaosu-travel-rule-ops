import { describe, expect, it } from "vitest";
import { getFallbackAssessment } from "@/lib/fallback";

describe("fallback", () => {
  it("returns a complete mock assessment with fallback metadata", () => {
    const result = getFallbackAssessment("network down");
    expect(result.mode).toBe("mock");
    expect(result.fallbackActive).toBe(true);
    expect(result.fallbackReason).toBe("network down");
    expect(result.evidenceCards.length).toBeGreaterThan(0);
    expect(result.ruleAtoms.length).toBeGreaterThan(0);
    expect(result.timeline.some((step) => step.status === "fallback")).toBe(true);
  });
});
