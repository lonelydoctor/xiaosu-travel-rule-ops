import { AppShell } from "@/components/AppShell";
import { EvidenceCard } from "@/components/EvidenceCard";
import evidence from "@/data/mock/evidence_cards.json";
import type { EvidenceCard as Evidence } from "@/lib/types";

export default function EvidencePage() {
  return (
    <AppShell active="/evidence">
      <section className="section-shell py-10">
        <h1 className="text-4xl font-semibold">证据卡</h1>
        <div className="mt-7 grid gap-4 md:grid-cols-2">
          {(evidence as Evidence[]).map((item) => <EvidenceCard key={item.id} evidence={item} />)}
        </div>
      </section>
    </AppShell>
  );
}
