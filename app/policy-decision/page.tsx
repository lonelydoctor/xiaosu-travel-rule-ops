import { AppShell } from "@/components/AppShell";
import { PolicyDecisionCard } from "@/components/PolicyDecisionCard";
import sample from "@/data/mock/sample_assessment_result.json";
import type { AssessmentResult } from "@/lib/types";

export default function PolicyDecisionPage() {
  const result = sample as AssessmentResult;
  return (
    <AppShell active="/policy-decision">
      <section className="section-shell py-10">
        <h1 className="text-4xl font-semibold">审批 / 报销判断</h1>
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          {result.policyDecisions.map((decision) => <PolicyDecisionCard key={decision.id} decision={decision} />)}
        </div>
      </section>
    </AppShell>
  );
}
