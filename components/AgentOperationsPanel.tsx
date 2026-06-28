import { BookOpenCheck, Bot, BriefcaseBusiness, ClipboardCheck, FileSearch, Layers3 } from "lucide-react";
import type { AssessmentResult } from "@/lib/types";
import { Panel } from "./shared";

const rows = [
  {
    capability: "输入理解",
    icon: Bot,
    platformSignal: "从服务单、订单、发票和员工提问中识别城市、日期、航司、舱位、酒店品牌和员工职级。",
    businessOutput: "减少行政和财务人工拆单，保证后续判断有统一上下文。"
  },
  {
    capability: "材料解析",
    icon: FileSearch,
    platformSignal: "读取航延证明、特殊处理公告、改签记录、酒店订单和打车发票。",
    businessOutput: "自动形成证据清单，缺失材料直接进入补件队列。"
  },
  {
    capability: "规则抽取",
    icon: BookOpenCheck,
    platformSignal: "把外部公告、航司票价规则和酒店品牌说明整理成可核对的规则条目。",
    businessOutput: "每个判断都有来源、适用条件、置信度和确认人。"
  },
  {
    capability: "政策映射",
    icon: Layers3,
    platformSignal: "把规则条目与企业差旅政策、城市差标、职级权限和费用口径匹配。",
    businessOutput: "输出可解释的审批、报销和客服建议，避免同案不同判。"
  },
  {
    capability: "清单生成",
    icon: ClipboardCheck,
    platformSignal: "生成证据包、知识库更新、客服话术、测试和负责人确认清单。",
    businessOutput: "形成可追溯的企业内部处理记录。"
  }
];

export function AgentOperationsPanel({ result }: { result: AssessmentResult }) {
  return (
    <Panel
      title="规则处理看板"
      action={
        <span className="inline-flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-700">
          <BriefcaseBusiness size={16} />
          企业内部中台
        </span>
      }
    >
      <div className="grid gap-4 xl:grid-cols-[.7fr_1.3fr]">
        <div className="rounded-lg border border-slate-200 bg-white/80 p-4">
          <p className="text-sm font-semibold text-slate-500">今日运行概览</p>
          <h3 className="mt-2 text-2xl font-semibold text-ink">从员工服务单到处理清单</h3>
          <div className="mt-4 grid gap-2">
            {[
              `证据卡 ${result.evidenceCards.length} 张`,
              `规则条目 ${result.ruleAtoms.length} 条`,
              `待确认 ${result.humanReviewQueue.length} 项`,
              `预计年度节省 人民币 ${result.roi.total_annual_savings.toLocaleString("zh-CN")}`
            ].map((item) => (
              <div key={item} className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-3">
          {rows.map((row) => {
            const Icon = row.icon;
            return (
              <article key={row.capability} className="rounded-lg border border-slate-200 bg-white/80 p-4">
                <div className="grid gap-3 md:grid-cols-[160px_1fr_1fr]">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-lg bg-sky-50 text-sky-700">
                      <Icon size={20} />
                    </span>
                    <p className="font-semibold text-ink">{row.capability}</p>
                  </div>
                  <p className="text-sm leading-6 text-slate-650">{row.platformSignal}</p>
                  <p className="text-sm leading-6 text-slate-650">{row.businessOutput}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </Panel>
  );
}
