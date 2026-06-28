import { AppShell } from "@/components/AppShell";
import { EmployeeServiceHome } from "@/components/EmployeeServiceHome";
import sample from "@/data/mock/sample_assessment_result.json";
import type { AssessmentResult } from "@/lib/types";

export default function HomePage() {
  const result = sample as AssessmentResult;
  return (
    <AppShell active="/">
      <EmployeeServiceHome result={result} />
    </AppShell>
  );
}
