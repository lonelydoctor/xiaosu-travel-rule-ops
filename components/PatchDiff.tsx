import type { KnowledgePatch } from "@/lib/types";

export function PatchDiff({ patch }: { patch: KnowledgePatch }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white/75 p-4">
      <h3 className="text-lg font-semibold">{patch.title}</h3>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
          <p className="text-sm font-semibold text-rose-700">旧口径</p>
          <p className="mt-2 leading-6 text-rose-900">{patch.before}</p>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
          <p className="text-sm font-semibold text-emerald-700">新口径</p>
          <p className="mt-2 leading-6 text-emerald-900">{patch.after}</p>
        </div>
      </div>
    </article>
  );
}
