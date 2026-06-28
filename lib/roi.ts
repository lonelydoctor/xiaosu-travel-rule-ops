import type { ROIModel } from "./types";

export const defaultRoiAssumptions = {
  monthly_travel_policy_questions: 10000,
  assisted_contact_ratio: 0.25,
  reduced_assisted_contacts_ratio: 0.3,
  avg_assisted_contact_cost_rmb: 50,
  monthly_expense_claims: 2000,
  exception_claim_ratio: 0.08,
  reduced_rework_ratio: 0.35,
  avg_rework_cost_rmb: 80,
  knowledge_ops_hours_per_month: 80,
  avg_hourly_cost_rmb: 120
};

export function calculateROI(input = defaultRoiAssumptions): ROIModel {
  const saved_support_cost_annual =
    input.monthly_travel_policy_questions *
    input.assisted_contact_ratio *
    input.reduced_assisted_contacts_ratio *
    input.avg_assisted_contact_cost_rmb *
    12;
  const saved_expense_rework_annual =
    input.monthly_expense_claims *
    input.exception_claim_ratio *
    input.reduced_rework_ratio *
    input.avg_rework_cost_rmb *
    12;
  const saved_knowledge_ops_annual =
    input.knowledge_ops_hours_per_month * input.avg_hourly_cost_rmb * 12;

  return {
    ...input,
    saved_support_cost_annual,
    saved_expense_rework_annual,
    saved_knowledge_ops_annual,
    total_annual_savings:
      saved_support_cost_annual + saved_expense_rework_annual + saved_knowledge_ops_annual,
    assumptions_explanation: [
      "用小宿驱动的微规则雷达减少客服重复政策问答。",
      "证据包前置降低异常报销退回和补材料次数。",
      "知识库补丁与智能客服回归测试减少运营人员手动同步规则。"
    ]
  };
}
