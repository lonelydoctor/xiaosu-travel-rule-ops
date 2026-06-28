import type { WatchTopic } from "@/lib/types";
import { RiskBadge } from "./shared";

const domainLabel: Record<WatchTopic["domain"], string> = {
  airline: "航司舱位",
  airport: "机场运行",
  fee: "机票费用",
  hotel: "酒店规则",
  disruption: "航班异常",
  invoice: "票据规则",
  reimbursement: "报销规则",
  ground_transport: "地面交通",
  international: "国际差旅",
  knowledge_base: "知识库验证"
};

export function WatchTopicCard({ topic }: { topic: WatchTopic }) {
  return (
    <article className="glass rounded-lg p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{domainLabel[topic.domain]}</p>
          <h3 className="mt-2 text-xl font-semibold">{topic.title}</h3>
        </div>
        <RiskBadge risk={topic.riskLevel} />
      </div>
      <p className="mt-3 leading-7 text-slate-650">{topic.description}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {topic.monitoredEntities.map((entity) => (
          <span key={entity} className="rounded-lg border border-slate-200 bg-white/70 px-3 py-1 text-sm text-slate-600">
            {entity}
          </span>
        ))}
      </div>
      <div className="mt-4 border-t border-slate-200 pt-4 text-sm text-slate-600">
        <span className="font-semibold text-ink">负责人：</span>{topic.humanOwner} · {topic.updateFrequency}
      </div>
      {topic.coverageStatus ? (
        <div className="mt-3 rounded-lg bg-white/70 px-3 py-2 text-sm font-semibold text-slate-700">
          覆盖状态：{topic.coverageStatus}
        </div>
      ) : null}
    </article>
  );
}
