"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Clock3, MessageSquareText, ShieldAlert } from "lucide-react";
import { loadStoredServiceCase, type StoredServiceCase } from "@/lib/client/serviceCaseStore";
import { KnowledgeBaseAssistant } from "./KnowledgeBaseAssistant";

function EmptyCurrentCase({ state }: { state: StoredServiceCase | null }) {
  const isStale = state?.status === "needs_recheck";
  return (
    <section className="surface-card rounded-2xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-amber-50 text-amber-700">
            {isStale ? <Clock3 size={23} /> : <ShieldAlert size={23} />}
          </span>
          <div>
            <p className="text-sm font-bold text-amber-800">当前暂无可用核验结论</p>
            <h1 className="mt-1 text-3xl font-bold text-ink">
              {isStale ? "服务单已变更，请先重新核验" : "请先完成一次差旅规则核验"}
            </h1>
            <p className="mt-3 max-w-3xl leading-7 text-slate-600">
              规则问答会读取当前服务单、上传材料和负责人确认状态。为避免回答旧舱位或旧酒店金额，系统只在核验完成后开放当前单问答。
            </p>
            {state?.reason ? <p className="mt-2 text-sm font-semibold text-amber-800">最近变化：{state.reason}</p> : null}
          </div>
        </div>
        <Link href="/verify" className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-3 font-bold text-white">
          回到差旅自助
          <ArrowRight size={17} />
        </Link>
      </div>
    </section>
  );
}

export function EmployeeKnowledgeCurrent() {
  const [state, setState] = useState<StoredServiceCase | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setState(loadStoredServiceCase());
    setLoaded(true);
  }, []);

  if (!loaded) {
    return (
      <section className="surface-card rounded-2xl p-6">
        <p className="font-bold text-slate-600">正在读取当前服务单...</p>
      </section>
    );
  }

  if (state?.status !== "complete" || !state.result) {
    return <EmptyCurrentCase state={state} />;
  }

  const result = state.result;
  return (
    <div className="grid gap-5">
      <section className="surface-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-50 text-sky-700">
              <MessageSquareText size={22} />
            </span>
            <div>
              <p className="text-sm font-bold text-sky-700">当前服务单问答</p>
              <h1 className="text-2xl font-bold text-ink">
                {result.employeeTrip.flightNo} / {result.employeeTrip.fareClass} 舱 · 酒店 {result.employeeTrip.hotelPriceRmb} 元/晚
              </h1>
            </div>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700">
            已完成核验
          </span>
        </div>
      </section>
      <KnowledgeBaseAssistant result={result} />
    </div>
  );
}
