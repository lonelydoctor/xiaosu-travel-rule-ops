import { AppShell } from "@/components/AppShell";
import { RuleAtomCard } from "@/components/RuleAtomCard";
import rules from "@/data/knowledge/rule_atoms.json";
import type { RuleAtom } from "@/lib/types";

export default function AdminRulesPage() {
  return (
    <AppShell active="/admin/rules" variant="admin">
      <section className="section-shell py-10">
        <h1 className="text-4xl font-semibold">规则条目展示</h1>
        <p className="mt-3 text-lg text-slate-600">每条规则都引用 source_registry，缺证据、低置信或需要实时查询的规则会进入负责人确认。</p>
        <div className="mt-7 grid gap-4 md:grid-cols-2">
          {(rules as RuleAtom[]).map((rule) => <RuleAtomCard key={rule.id} rule={rule} />)}
        </div>
      </section>
    </AppShell>
  );
}
