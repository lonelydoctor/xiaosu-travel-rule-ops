import { AppShell } from "@/components/AppShell";
import { RuleVerificationWorkbench } from "@/components/RuleVerificationWorkbench";
import sample from "@/data/mock/sample_assessment_result.json";
import type { AssessmentResult } from "@/lib/types";

export default function VerifyPage() {
  const result = sample as AssessmentResult;
  return (
    <AppShell active="/verify" variant="employee">
      <RuleVerificationWorkbench initialResult={result} role="employee" />
    </AppShell>
  );
}
