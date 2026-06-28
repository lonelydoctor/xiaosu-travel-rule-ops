"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Bot,
  Building2,
  CheckCircle2,
  Gauge,
  SearchCheck,
  Sparkles
} from "lucide-react";
import type { AssessmentResult } from "@/lib/types";
import { AgentOperationsPanel } from "./AgentOperationsPanel";
import { KnowledgeBaseAssistant } from "./KnowledgeBaseAssistant";

const serviceCards = [
  {
    title: "员工差旅自助",
    desc: "员工可以问差旅规定、上传行程和票据，查看能否报销、缺什么材料、下一步怎么处理。",
    icon: SearchCheck,
    href: "/verify",
    cta: "进入员工入口"
  },
  {
    title: "管理员后台",
    desc: "管理人员维护制度、检查航司酒店外部规则、复核异常单并确认知识库更新。",
    icon: Building2,
    href: "/admin/verify",
    cta: "进入管理员入口"
  }
];

export function EmployeeServiceHome({ result }: { result: AssessmentResult }) {
  const blockingTests = result.regressionTests.filter((test) => test.blockRelease).length;
  const reviewItems = result.humanReviewQueue.length;

  return (
    <section className="section-shell grid gap-6 py-6 lg:py-8">
      <div className="surface-card relative min-h-[620px] overflow-hidden rounded-2xl">
        <img
          src="/agent-ops-hero.png"
          alt="商旅规则系统把外部规则输入转为企业内部审批和确认事项"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white/86 to-white/22" />
        <div className="absolute inset-0 bg-gradient-to-t from-sky-950/8 via-transparent to-white/18" />

        <div className="relative grid min-h-[620px] gap-6 p-6 lg:grid-cols-[minmax(0,1.2fr)_360px] lg:p-8 xl:grid-cols-[minmax(0,1fr)_420px] 2xl:grid-cols-[minmax(0,1fr)_460px]">
          <div className="flex min-w-0 flex-col justify-center">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-sky-200 bg-white/80 px-4 py-2 text-sm font-bold text-sky-800 shadow-sm backdrop-blur">
              <Sparkles size={16} />
              企业商旅规则运营层
            </div>
            <h1 className="mt-6 max-w-[960px] text-[clamp(44px,5.1vw,82px)] font-bold leading-none tracking-normal text-ink">
              智行天下商旅智能体
            </h1>
            <div className="mt-8 flex flex-wrap items-center gap-4 lg:flex-nowrap">
              <Link
                href="/verify"
                className="inline-flex min-h-14 shrink-0 items-center gap-2 rounded-xl bg-ink px-6 py-3 text-lg font-bold text-white shadow-lg shadow-slate-900/18"
              >
                进入员工差旅自助
                <ArrowRight size={20} />
              </Link>
              <Link
                href="/admin/verify"
                className="inline-flex min-h-14 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white/90 px-6 py-3 text-lg font-bold text-slate-700 shadow-sm backdrop-blur"
              >
                进入管理员后台
                <Building2 size={20} />
              </Link>
            </div>
          </div>

          <aside className="self-center rounded-2xl border border-white/72 bg-white/82 p-5 shadow-glass backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <Bell size={23} />
              </span>
              <div>
                <p className="text-lg font-bold">选择使用入口</p>
                <p className="text-sm text-slate-500">不同角色进入不同工作台</p>
              </div>
            </div>
            <div className="mt-5 grid gap-3">
              {serviceCards.map((item) => {
                const Icon = item.icon;
                return (
                  <Link key={item.title} href={item.href} className="rounded-xl border border-slate-200 bg-white/86 p-4 transition hover:border-sky-200 hover:shadow-glass">
                    <div className="flex items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-600">
                        <Icon size={19} />
                      </span>
                      <div>
                        <p className="font-bold text-ink">{item.title}</p>
                        <p className="mt-1 text-sm leading-6 text-slate-600">{item.desc}</p>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/92 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-bold text-amber-900">负责人确认</span>
                <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-amber-800">{result.humanReviewQueue.length} 项</span>
              </div>
              <p className="mt-2 text-sm leading-6 text-amber-900">高风险或阻断项需财务、差旅管理员或客服负责人确认。</p>
            </div>
          </aside>
        </div>
      </div>

      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <Bot size={22} />
          </span>
          <div>
            <p className="font-bold text-ink">本次处理流程</p>
            <p className="text-sm leading-6 text-slate-600">查外部规则、核对企业政策、列出材料缺口、交给负责人确认</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {serviceCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.title} href={card.href} className="surface-card rounded-2xl p-5 transition hover:-translate-y-0.5 hover:border-sky-200">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-sky-50 text-sky-700">
                <Icon size={23} />
              </span>
              <h2 className="mt-4 text-xl font-bold">{card.title}</h2>
              <p className="mt-2 min-h-20 leading-7 text-slate-600">{card.desc}</p>
              <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-sky-700">
                {card.cta}
                <ArrowRight size={15} />
              </span>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center gap-3">
            <Gauge className="text-sky-700" />
            <h2 className="text-2xl font-bold">差旅规则处理流程</h2>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-5">
            {[
              ["外部变化", "航司、酒店、航变、发票规则"],
              ["小宿研究", "多源检索与深度归纳"],
              ["规则条目", "条件、例外、置信度、确认人"],
              ["企业决策", "审批、报销、客服动作"],
              ["发布状态", "知识库更新与测试确认"]
            ].map(([title, detail], index) => (
              <div key={title} className="rounded-xl border border-slate-200 bg-white/82 p-4">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink text-sm font-bold text-white">{index + 1}</span>
                <p className="mt-3 font-bold">{title}</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">{detail}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="text-emerald-700" />
            <h2 className="text-2xl font-bold">今日运行摘要</h2>
          </div>
          <div className="mt-5 grid gap-3">
            {[
              ["年度可解释节省", `人民币 ${result.roi.total_annual_savings.toLocaleString()}`],
              ["阻断发布风险", `${blockingTests + reviewItems} 项`],
              ["确认人覆盖", "财务、行政、客服负责人"]
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white/82 px-4 py-3">
                <span className="font-semibold text-slate-600">{label}</span>
                <span className="font-bold text-ink">{value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <AgentOperationsPanel result={result} />
        <KnowledgeBaseAssistant result={result} compact />
      </div>
    </section>
  );
}
