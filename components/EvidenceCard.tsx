import { ExternalLink } from "lucide-react";
import type { EvidenceCard as Evidence } from "@/lib/types";
import { RiskBadge } from "./shared";

export function EvidenceCard({ evidence }: { evidence: Evidence }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white/75 p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold">{evidence.title}</h3>
        <RiskBadge risk={evidence.riskLevel} />
      </div>
      <p className="mt-3 font-medium text-slate-800">{evidence.claim}</p>
      <p className="mt-2 leading-6 text-slate-600">{evidence.excerpt}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
        <span>置信度 {(evidence.confidence * 100).toFixed(0)}% · {evidence.retrievedAt}</span>
        <a className="inline-flex items-center gap-1 font-semibold text-sky-700" href={evidence.url}>
          查看证据
          <ExternalLink size={14} />
        </a>
      </div>
    </article>
  );
}
