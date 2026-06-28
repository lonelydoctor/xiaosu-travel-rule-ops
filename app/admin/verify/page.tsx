import { AppShell } from "@/components/AppShell";
import { RuleVerificationWorkbench } from "@/components/RuleVerificationWorkbench";
import sample from "@/data/mock/sample_assessment_result.json";
import type { AssessmentResult } from "@/lib/types";

export default function AdminVerifyPage() {
  const result = sample as AssessmentResult;
  return (
    <AppShell active="/admin/verify" variant="admin">
      <RuleVerificationWorkbench initialResult={result} role="manager" />
    </AppShell>
  );
}
