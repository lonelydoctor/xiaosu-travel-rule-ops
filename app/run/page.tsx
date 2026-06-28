import { AppShell } from "@/components/AppShell";
import { ResearchRunControl } from "@/components/ResearchRunControl";
import { Panel } from "@/components/shared";
import { ResearchTimeline } from "@/components/ResearchTimeline";
import sample from "@/data/mock/sample_assessment_result.json";
import type { AssessmentResult } from "@/lib/types";

export default function RunPage() {
  const result = sample as AssessmentResult;
  return (
    <AppShell active="/run">
      <section className="section-shell grid gap-5 py-10">
        <ResearchRunControl />
        <Panel title="小宿规则雷达时间线">
          <ResearchTimeline steps={result.timeline} />
        </Panel>
      </section>
    </AppShell>
  );
}
