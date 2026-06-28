import { loadKnowledgeBase } from "./loadKnowledge";
import type { CoverageStatus, KnowledgeCoverageItem } from "@/lib/types";

const statusRank: Record<CoverageStatus, number> = {
  complete: 5,
  partial: 4,
  needs_live_api: 3,
  monitor_only: 2,
  missing: 1
};

export function getCoverageMatrix(): KnowledgeCoverageItem[] {
  return loadKnowledgeBase().coverageMatrix;
}

export function summarizeCoverage() {
  const matrix = getCoverageMatrix();
  const counts = matrix.reduce<Record<CoverageStatus, number>>(
    (acc, item) => {
      acc[item.coverageStatus] += 1;
      return acc;
    },
    { complete: 0, partial: 0, monitor_only: 0, missing: 0, needs_live_api: 0 }
  );
  const score = Math.round(
    (matrix.reduce((sum, item) => sum + statusRank[item.coverageStatus], 0) / (matrix.length * statusRank.complete)) * 100
  );
  return { total: matrix.length, counts, score };
}

export function getCoverageByDomain(domainId: string) {
  return getCoverageMatrix().find((item) => item.id === domainId);
}
