"use client";

import { useMemo, useState } from "react";
import {
  BellDot,
  Building2,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Send,
  ShieldCheck,
  Smartphone,
  UsersRound
} from "lucide-react";
import channels from "@/data/mock/im_channels.json";
import type { AssessmentResult, EnterpriseIMChannel, EnterpriseIMChannelConfig, EnterpriseIMReply } from "@/lib/types";

const channelConfigs = channels as EnterpriseIMChannelConfig[];

const statusText: Record<EnterpriseIMChannelConfig["status"], string> = {
  sandbox_ready: "已启用",
  planned: "待配置",
  needs_admin: "需管理员开通"
};

const statusClass: Record<EnterpriseIMReply["cards"][number]["status"], string> = {
  ready: "border-emerald-200 bg-emerald-50 text-emerald-800",
  attention: "border-amber-200 bg-amber-50 text-amber-800",
  blocked: "border-rose-200 bg-rose-50 text-rose-800",
  info: "border-slate-200 bg-slate-50 text-slate-700"
};

function channelQuestion(channelId: EnterpriseIMChannel, result: AssessmentResult) {
  if (channelId === "feishu") {
    return `${result.employeeTrip.hotelName} ${result.employeeTrip.hotelPriceRmb} 元/晚是否超差标？需要谁确认？`;
  }
  if (channelId === "dingtalk") {
    return "航班取消后改签、延住酒店和打车费还缺哪些材料？";
  }
  return `当前 ${result.employeeTrip.flightNo} / ${result.employeeTrip.fareClass} 舱能报销吗？`;
}

export function EnterpriseIMIntegrationPanel({
  result,
  resultIsFresh
}: {
  result: AssessmentResult;
  resultIsFresh: boolean;
}) {
  const [activeChannel, setActiveChannel] = useState<EnterpriseIMChannel>("wecom");
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState<EnterpriseIMReply | null>(null);
  const activeConfig = useMemo(
    () => channelConfigs.find((channel) => channel.id === activeChannel) ?? channelConfigs[0],
    [activeChannel]
  );
  const question = channelQuestion(activeChannel, result);

  async function sendSandboxMessage() {
    if (!resultIsFresh) return;
    setLoading(true);
    try {
      const response = await fetch("/api/im/webhook", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          channel: activeChannel,
          conversationType: activeChannel === "wecom" ? "direct" : "group",
          sender: {
            id: "u-lin-che",
            name: result.employeeTrip.employeeName,
            role: "employee",
            department: result.employeeTrip.department
          },
          text: question,
          attachments: ["电子客票行程单.pdf", "万豪万枫住宿发票.pdf", "航班取消通知截图.png"],
          result
        })
      });
      const data = (await response.json()) as { result?: EnterpriseIMReply };
      setReply(data.result ?? null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
            <MessageCircle size={24} />
          </span>
          <div>
            <p className="text-sm font-bold text-indigo-700">企业 IM 对话入口</p>
            <h2 className="mt-1 text-2xl font-bold text-ink">多端差旅规则服务</h2>
          </div>
        </div>
        <span className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-bold text-indigo-700">
          <ShieldCheck size={16} />
          通道已启用
        </span>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[.85fr_1.15fr]">
        <div className="grid gap-3">
          {channelConfigs.map((channel) => (
            <button
              key={channel.id}
              type="button"
              onClick={() => {
                setActiveChannel(channel.id);
                setReply(null);
              }}
              className={`rounded-xl border p-4 text-left transition ${
                activeChannel === channel.id
                  ? "border-indigo-300 bg-indigo-50 shadow-sm"
                  : "border-slate-200 bg-white/82 hover:border-indigo-200"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-500">{channel.provider}</p>
                  <h3 className="mt-1 text-lg font-bold text-ink">{channel.name}</h3>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-indigo-700">
                  {statusText[channel.status]}
                </span>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-600">{channel.entryPoint}</p>
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-slate-500">当前通道</p>
              <h3 className="mt-1 text-xl font-bold text-ink">{activeConfig.provider} · {activeConfig.name}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">负责人：{activeConfig.ownerRole}</p>
            </div>
            <button
              type="button"
              onClick={sendSandboxMessage}
              disabled={!resultIsFresh || loading}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? <Loader2 className="animate-spin" size={17} /> : <Send size={17} />}
              发送消息
            </button>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[.95fr_1.05fr]">
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-500">
                <Smartphone size={17} />
                员工消息
              </div>
              <div className="mt-3 rounded-2xl rounded-tl-sm bg-white p-4 shadow-sm">
                <p className="text-sm font-bold text-ink">{result.employeeTrip.employeeName}</p>
                <p className="mt-2 leading-7 text-slate-700">{question}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {["电子客票行程单.pdf", "住宿发票.pdf", "航班取消通知.png"].map((file) => (
                    <span key={file} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-600">
                      {file}
                    </span>
                  ))}
                </div>
              </div>
              {!resultIsFresh ? (
                <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
                  当前服务单已更新，请先完成核验。
                </p>
              ) : null}
            </div>

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-indigo-700">
                <BellDot size={17} />
                Agent 回复预览
              </div>
              {reply ? (
                <div className="mt-3 grid gap-3">
                  <p className="whitespace-pre-line rounded-2xl rounded-tr-sm bg-white p-4 text-sm leading-7 text-slate-700 shadow-sm">
                    {reply.replyText}
                  </p>
                  <div className="grid gap-2">
                    {reply.cards.map((card) => (
                      <div key={card.title} className={`rounded-lg border px-3 py-2 ${statusClass[card.status]}`}>
                        <p className="font-bold">{card.title}</p>
                        <p className="mt-1 text-sm leading-6">{card.content}</p>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-lg bg-white/80 px-3 py-2 text-sm font-semibold text-indigo-800">
                    引用 {reply.references.ruleIds.length} 条规则、{reply.references.evidenceIds.length} 份证据；确认人：{reply.references.reviewerRole}
                  </div>
                </div>
              ) : (
                <div className="mt-3 grid gap-3">
                  <div className="rounded-2xl rounded-tr-sm bg-white p-4 text-sm leading-7 text-slate-600 shadow-sm">
                    发送后生成企业 IM 回复卡片。
                  </div>
                  <div className="grid gap-2">
                    {activeConfig.supportedActions.map((action) => (
                      <div key={action} className="flex items-start gap-2 rounded-lg bg-white/80 px-3 py-2 text-sm leading-6 text-slate-700">
                        <CheckCircle2 className="mt-0.5 shrink-0 text-indigo-700" size={16} />
                        {action}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {activeConfig.securityNotes.map((note) => (
              <div key={note} className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-sm leading-6 text-slate-600">
                <div className="mb-2 flex items-center gap-2 font-bold text-slate-700">
                  <UsersRound size={16} />
                  接入约束
                </div>
                {note}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
