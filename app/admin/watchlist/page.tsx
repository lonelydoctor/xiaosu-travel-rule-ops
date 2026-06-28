import { AppShell } from "@/components/AppShell";
import { KnowledgeCoverageMatrix } from "@/components/KnowledgeCoverageMatrix";
import { WatchTopicCard } from "@/components/WatchTopicCard";
import topics from "@/data/knowledge/watch_topics.json";
import type { WatchTopic } from "@/lib/types";

export default function AdminWatchlistPage() {
  return (
    <AppShell active="/admin/watchlist" variant="admin">
      <section className="section-shell py-10">
        <h1 className="text-4xl font-semibold">12 类商旅规则覆盖与监控</h1>
        <p className="mt-3 text-lg text-slate-600">监控外部高时效规则，驱动企业内部审批、报销、客服、知识库更新和客服 Agent 回归测试。</p>
        <div className="mt-7">
          <KnowledgeCoverageMatrix compact />
        </div>
        <div className="mt-7 grid gap-4 md:grid-cols-2">
          {(topics as WatchTopic[]).map((topic) => <WatchTopicCard key={topic.id} topic={topic} />)}
        </div>
      </section>
    </AppShell>
  );
}
