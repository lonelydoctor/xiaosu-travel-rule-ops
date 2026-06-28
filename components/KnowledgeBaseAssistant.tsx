"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BookOpenCheck,
  CheckCircle2,
  FileText,
  Loader2,
  MessageSquareText,
  Search,
  Send,
  ShieldAlert,
  UserCheck
} from "lucide-react";
import { buildKnowledgeAssistantAnswer, type AssistantAnswer } from "@/lib/orchestrator/knowledgeAssistantFallback";
import type { AssessmentResult, EvidenceCard, RuleAtom } from "@/lib/types";
import { Panel, RiskBadge } from "./shared";

const presets = [
  "当前舱位能报销吗？",
  "这次改签是否属于同一物理舱位内变更？",
  "燃油附加费是否需要单独说明？",
  "航站楼或值机柜台变化会影响误机责任吗？",
  "台风/空管取消航班需要哪些材料？",
  "航司原因和天气原因导致的食宿承担有什么不同？",
  "这个酒店品牌属于什么等级？",
  "展会/旺季导致酒店超标怎么处理？",
  "协议酒店满房后平台外散订需要补什么材料？",
  "国际差旅外币票据如何报销？"
];

const targetSystemLabel: Record<string, string> = {
  Feishu: "飞书知识库",
  Confluence: "企业知识库",
  Zendesk: "客服工单知识库",
  WeCom: "企业微信",
  ExpenseSystem: "费控系统"
};

const ruleDomainLabel: Record<RuleAtom["domain"], string> = {
  airline: "舱位规则",
  airport: "机场规则",
  fee: "费用规则",
  hotel: "酒店规则",
  disruption: "航变规则",
  invoice: "票据规则",
  reimbursement: "报销规则",
  ground_transport: "用车规则",
  international: "国际规则",
  knowledge_base: "知识库规则"
};

function byId<T extends { id: string }>(items: T[], ids: string[]) {
  return ids.map((id) => items.find((item) => item.id === id)).filter(Boolean) as T[];
}

function displayRuleId(rule: RuleAtom) {
  const suffix = rule.id.split("-").at(-1) ?? rule.id;
  return `${ruleDomainLabel[rule.domain]}-${suffix}`;
}

function displayPatchTitle(title: string) {
  return title.replaceAll("补丁", "更新");
}

function EvidenceReference({ evidence }: { evidence: EvidenceCard }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white/80 p-3">
      <p className="text-sm font-semibold text-ink">{evidence.title}</p>
      <p className="mt-1 text-sm leading-6 text-slate-600">{evidence.claim}</p>
      <p className="mt-2 text-xs font-medium text-slate-500">
        来源已归档 · 置信度 {Math.round(evidence.confidence * 100)}%
      </p>
    </div>
  );
}

function RuleReference({ rule }: { rule: RuleAtom }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white/80 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">{displayRuleId(rule)}</p>
        <RiskBadge risk={rule.riskLevel} />
      </div>
      <p className="mt-2 text-sm leading-6 text-slate-600">{rule.ruleText}</p>
      <p className="mt-2 text-xs font-medium text-amber-700">
        {rule.humanReviewRequired ? "需要负责人确认" : "可按规则通过"}
      </p>
    </div>
  );
}

export function KnowledgeBaseAssistant({ result, compact = false }: { result: AssessmentResult; compact?: boolean }) {
  const [question, setQuestion] = useState(presets[0]);
  const [status, setStatus] = useState<"idle" | "loading" | "answered">("idle");
  const [answer, setAnswer] = useState<AssistantAnswer>(() => buildKnowledgeAssistantAnswer(presets[0], result));

  useEffect(() => {
    setAnswer(buildKnowledgeAssistantAnswer(question, result));
  }, [result]);

  const blockedPatches = result.knowledgePatches.filter((patch) => patch.releaseBlocked).length;
  const referencedRules = useMemo(() => byId(result.ruleAtoms, answer.ruleIds), [answer.ruleIds, result.ruleAtoms]);
  const referencedEvidence = useMemo(
    () => byId(result.evidenceCards, answer.evidenceIds),
    [answer.evidenceIds, result.evidenceCards]
  );

  async function askAssistant(nextQuestion = question) {
    if (!nextQuestion.trim()) return;
    setQuestion(nextQuestion);
    setStatus("loading");
    try {
      const response = await fetch("/api/knowledge-chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: nextQuestion, result })
      });
      if (!response.ok) throw new Error(`knowledge chat returned ${response.status}`);
      const data = (await response.json()) as { answer?: AssistantAnswer };
      setAnswer(data.answer ?? buildKnowledgeAssistantAnswer(nextQuestion, result));
    } catch {
      setAnswer(buildKnowledgeAssistantAnswer(nextQuestion, result));
    } finally {
      setStatus("answered");
    }
  }

  if (compact) {
    return (
      <Panel
        title="企业规则知识库与人工问答"
        action={
          <span className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700">
            <UserCheck size={16} />
            {blockedPatches} 条待确认
          </span>
        }
      >
        <div className="grid gap-4">
          <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700">
                <BookOpenCheck size={22} />
              </span>
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-ink">企业规则知识库</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  把外部规则和本次判断写成客服、财务和费控都能使用的口径。
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-2">
              {result.knowledgePatches.slice(0, 2).map((patch) => (
                <div key={patch.id} className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <p className="min-w-0 truncate text-sm font-bold text-ink">{displayPatchTitle(patch.title)}</p>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-bold ${
                      patch.releaseBlocked ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
                    }`}
                    >
                      {patch.releaseBlocked ? "暂不发布" : "可发布"}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">{patch.after}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700">
                <MessageSquareText size={22} />
              </span>
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-ink">询问规则助手</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  答案会引用规则条目、证据资料和确认人；无法确认时转负责人处理。
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-2">
              {presets.slice(0, 5).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => askAssistant(preset)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm font-semibold leading-6 text-slate-700 transition hover:border-sky-200 hover:text-sky-800"
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-sky-100 bg-sky-50/75 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-ink">{answer.title}</p>
                <RiskBadge risk={answer.risk} />
              </div>
              <p className="mt-2 max-h-28 overflow-hidden text-sm leading-6 text-slate-700">{answer.answer}</p>
              <div className="mt-3 rounded-lg bg-white/80 px-3 py-2 text-xs font-bold text-sky-800">
                来源：{referencedRules.length} 条规则 + {referencedEvidence.length} 份证据；确认人 {answer.reviewerRole}
              </div>
            </div>
          </div>
        </div>
      </Panel>
    );
  }

  return (
    <Panel
      title="企业规则知识库与人工问答"
      action={
        <span className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700">
          <UserCheck size={16} />
          {blockedPatches} 条更新待确认
        </span>
      }
    >
      <div className="grid gap-4 xl:grid-cols-[.95fr_1.05fr]">
        <div className="grid gap-4">
          <div className="rounded-lg border border-slate-200 bg-white/80 p-4">
            <div className="flex items-center gap-3">
              <BookOpenCheck className="text-sky-700" size={22} />
              <div>
                <h3 className="text-lg font-semibold">企业规则知识库</h3>
                <p className="mt-1 text-sm text-slate-600">把外部规则和本次判断写成客服、财务和费控都能使用的口径。</p>
              </div>
            </div>
            <div className="mt-4 grid gap-3">
              {result.knowledgePatches.map((patch) => (
                <article key={patch.id} className="rounded-lg border border-slate-200 bg-slate-50/80 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-500">{targetSystemLabel[patch.targetSystem] ?? patch.targetSystem}</p>
                      <h4 className="mt-1 font-semibold text-ink">{displayPatchTitle(patch.title)}</h4>
                    </div>
                    <span
                      className={`rounded-lg px-3 py-1 text-sm font-semibold ${
                        patch.releaseBlocked ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {patch.releaseBlocked ? "暂不发布" : "可发布"}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <div className="rounded-lg border border-rose-100 bg-white/80 p-3">
                      <p className="text-xs font-semibold text-rose-700">旧口径</p>
                      <p className="mt-1 text-sm leading-6 text-slate-650">{patch.before}</p>
                    </div>
                    <div className="rounded-lg border border-emerald-100 bg-white/80 p-3">
                      <p className="text-xs font-semibold text-emerald-700">新口径</p>
                      <p className="mt-1 text-sm leading-6 text-slate-650">{patch.after}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white/80 p-4">
          <div className="flex items-center gap-3">
            <MessageSquareText className="text-sky-700" size={22} />
            <div>
              <h3 className="text-lg font-semibold">询问规则助手</h3>
              <p className="mt-1 text-sm text-slate-600">行政和财务可用自然语言核查规则。答案会引用规则条目、证据资料和确认人；无法确认时转负责人处理。</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => askAssistant(preset)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-sky-200 hover:text-sky-800"
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="mt-4">
            <label htmlFor="kb-question" className="text-sm font-semibold text-slate-700">
              行政/财务问题
            </label>
            <div className="mt-2 grid gap-2 md:grid-cols-[1fr_auto]">
              <textarea
                id="kb-question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                className="min-h-24 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-ink outline-none transition focus:border-sky-300 focus:ring-4 focus:ring-sky-100"
              />
              <button
                type="button"
                onClick={() => askAssistant()}
                disabled={status === "loading" || !question.trim()}
                className="inline-flex min-w-40 items-center justify-center gap-2 rounded-lg bg-ink px-5 py-3 text-sm font-semibold text-white transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
              >
                {status === "loading" ? <Loader2 className="animate-spin" size={17} /> : <Send size={17} />}
                {status === "loading" ? "查询中" : "询问规则助手"}
              </button>
            </div>
          </div>

          <div className="mt-4 rounded-lg border border-sky-100 bg-sky-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {status === "loading" ? <Loader2 className="animate-spin text-sky-700" size={18} /> : <CheckCircle2 className="text-sky-700" size={18} />}
                <h4 className="font-semibold text-ink">{answer.title}</h4>
              </div>
              <RiskBadge risk={answer.risk} />
            </div>
            <p className="mt-3 leading-7 text-slate-700">{answer.answer}</p>
            <div className="mt-3 rounded-lg border border-sky-100 bg-white/75 px-3 py-2 text-sm font-semibold text-sky-800">
              答案来源：{referencedRules.length} 条规则条目 + {referencedEvidence.length} 份证据资料；置信度 {Math.round(answer.confidence * 100)}%；确认人 {answer.reviewerRole}
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-white/80 bg-white/75 p-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <ShieldAlert size={16} />
                  负责人确认建议
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  确认人：{answer.reviewerRole}。答案置信度 {Math.round(answer.confidence * 100)}%，高风险项需要负责人确认。
                </p>
              </div>
              <div className="rounded-lg border border-white/80 bg-white/75 p-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Search size={16} />
                  下一步
                </p>
                <ul className="mt-2 grid gap-1 text-sm leading-6 text-slate-600">
                  {answer.nextSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <FileText size={16} />
                匹配规则条目
              </p>
              <div className="grid gap-2">
                {referencedRules.map((rule) => <RuleReference key={rule.id} rule={rule} />)}
              </div>
            </div>
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <BookOpenCheck size={16} />
                引用证据
              </p>
              <div className="grid gap-2">
                {referencedEvidence.map((evidence) => <EvidenceReference key={evidence.id} evidence={evidence} />)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Panel>
  );
}
