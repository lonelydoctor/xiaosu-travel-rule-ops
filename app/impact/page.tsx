import { AppShell } from "@/components/AppShell";
import { ImpactMap } from "@/components/ImpactMap";
import sample from "@/data/mock/sample_assessment_result.json";
import type { AssessmentResult } from "@/lib/types";

export default function ImpactPage() {
  const result = sample as AssessmentResult;
  return (
    <AppShell active="/impact">
      <section className="section-shell py-10">
        <ImpactMap findings={result.impactFindings} />
      </section>
    </AppShell>
  );
}
