import { describe, expect, it } from "vitest";
import { calculateROI } from "@/lib/roi";

describe("calculateROI", () => {
  it("calculates the default annual savings model", () => {
    const roi = calculateROI();
    expect(roi.saved_support_cost_annual).toBe(450000);
    expect(roi.saved_expense_rework_annual).toBe(53760);
    expect(roi.saved_knowledge_ops_annual).toBe(115200);
    expect(roi.total_annual_savings).toBe(618960);
  });
});
