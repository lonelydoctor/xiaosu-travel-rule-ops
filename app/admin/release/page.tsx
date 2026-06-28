import { AppShell } from "@/components/AppShell";
import { KnowledgeBaseAssistant } from "@/components/KnowledgeBaseAssistant";
import { PatchDiff } from "@/components/PatchDiff";
import { ReleasePackSummary } from "@/components/ReleasePackSummary";
import { ROIWidget } from "@/components/ROIWidget";
import sample from "@/data/mock/sample_assessment_result.json";
import type { AssessmentResult } from "@/lib/types";

export default function AdminReleasePage() {
  const result = sample as AssessmentResult;
  return (
    <AppShell active="/admin/release" variant="admin">
      <section className="section-shell grid gap-5 py-10">
        <ReleasePackSummary releasePack={result.releasePack} />
        <KnowledgeBaseAssistant result={result} />
        <div className="grid gap-4 md:grid-cols-2">
          {result.knowledgePatches.map((patch) => <PatchDiff key={patch.id} patch={patch} />)}
        </div>
        <ROIWidget roi={result.roi} />
      </section>
    </AppShell>
  );
}
