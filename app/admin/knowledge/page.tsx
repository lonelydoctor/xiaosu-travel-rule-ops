import { AppShell } from "@/components/AppShell";
import { AgentOperationsPanel } from "@/components/AgentOperationsPanel";
import { KnowledgeBaseAssistant } from "@/components/KnowledgeBaseAssistant";
import sample from "@/data/mock/sample_assessment_result.json";
import type { AssessmentResult } from "@/lib/types";

export default function AdminKnowledgePage() {
  const result = sample as AssessmentResult;
  return (
    <AppShell active="/admin/knowledge" variant="admin">
      <section className="section-shell grid gap-5 py-10">
        <KnowledgeBaseAssistant result={result} />
        <AgentOperationsPanel result={result} />
      </section>
    </AppShell>
  );
}
