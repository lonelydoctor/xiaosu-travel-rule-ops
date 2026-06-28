"use client";

import { useState } from "react";
import { Building2, CheckCircle2, DatabaseZap, RefreshCw, ShieldCheck, UserRound } from "lucide-react";
import oaContext from "@/data/mock/oa_context.json";
import type { OAIntegrationContext } from "@/lib/types";

const systemLabel: Record<OAIntegrationContext["connectors"][number]["system"], string> = {
  OA: "OA 审批",
  HR: "人力档案",
  Expense: "费控系统",
  KnowledgeBase: "知识库"
};

export function OAIntegrationPanel() {
  const [context, setContext] = useState(oaContext as OAIntegrationContext);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("已读取 OA 单据上下文");

  async function syncContext() {
    setLoading(true);
    setMessage("正在同步 OA 数据");
    try {
      const response = await fetch("/api/oa/context", { method: "POST" });
      const data = await response.json();
      setContext(data.context as OAIntegrationContext);
      setMessage(data.fallbackReason ?? "已同步 OA 上下文");
    } catch {
      setMessage("OA 数据同步失败，已保留最近一次单据上下文");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-sky-50 text-sky-700">
            <Building2 size={24} />
          </span>
          <div>
            <p className="text-sm font-bold text-sky-700">嵌入企业 OA</p>
            <h2 className="mt-1 text-2xl font-bold text-ink">{context.moduleName}</h2>
          </div>
        </div>
        <button
          type="button"
          onClick={syncContext}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-2 text-sm font-bold text-sky-800"
        >
          <RefreshCw className={loading ? "animate-spin" : ""} size={17} />
          同步 OA 数据
        </button>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[1.05fr_.95fr]">
        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-slate-50 text-slate-700">
                <UserRound size={19} />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-500">当前员工</p>
                <p className="text-lg font-bold text-ink">
                  {context.employee.name} / {context.employee.level} / {context.employee.department}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-700">
              成本中心 {context.employee.costCenter}
            </span>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs font-bold text-slate-500">OA 单号</p>
              <p className="mt-1 font-bold text-ink">{context.expenseClaim.id}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs font-bold text-slate-500">当前审批人</p>
              <p className="mt-1 font-bold text-ink">{context.expenseClaim.currentApprover}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs font-bold text-slate-500">费用金额</p>
              <p className="mt-1 font-bold text-ink">人民币 {context.expenseClaim.amountRmb.toLocaleString()}</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-500">
            <DatabaseZap size={17} />
            连接状态
          </div>
          <div className="mt-3 grid gap-2">
            {context.connectors.map((connector) => (
              <div key={connector.system} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                <div>
                  <p className="font-bold text-ink">{systemLabel[connector.system]}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{connector.message}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">
                  <ShieldCheck size={13} />
                  已连接
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-800">
            <CheckCircle2 size={16} />
            {message}
          </div>
        </div>
      </div>
    </section>
  );
}
