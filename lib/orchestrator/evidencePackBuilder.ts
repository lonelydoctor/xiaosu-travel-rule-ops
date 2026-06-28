import type { AssessmentResult, ExpenseEvidencePack } from "@/lib/types";

export function buildEvidencePack(result: AssessmentResult): ExpenseEvidencePack {
  const pack = result.expenseEvidencePack;
  return {
    ...pack,
    source_evidence: result.evidenceCards.filter((card) =>
      ["ev-disruption-001", "ev-proof-001"].includes(card.id)
    )
  };
}
