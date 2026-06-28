import { getFallbackRules } from "@/lib/fallback";
import type { EvidenceCard, RuleAtom } from "@/lib/types";

export function extractRuleAtoms(evidenceCards: EvidenceCard[]): RuleAtom[] {
  if (!evidenceCards.length) {
    return getFallbackRules("No evidence supplied to extractor");
  }

  const fallback = getFallbackRules("Deterministic extractor fallback");
  return fallback.filter((rule) =>
    evidenceCards.some((card) => card.linkedRuleAtomIds.includes(rule.id) || rule.sourceIds.includes(card.sourceId))
  );
}
