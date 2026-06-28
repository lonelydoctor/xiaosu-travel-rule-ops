"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardCheck, ShieldAlert, ShieldCheck } from "lucide-react";
import type { AssessmentResult } from "@/lib/types";

export function ReleaseGatePanel({ result }: { result: AssessmentResult }) {
  const [confirmedOwners, setConfirmedOwners] = useState<string[]>([]);
  const blockers = [
    ...result.regressionTests.filter((test) => test.blockRelease || test.status === "failing").map((test) => `智能客服测试待处理：${test.question}`),
    ...result.policyDecisions.filter((decision) => decision.humanReviewRequired || decision.riskLevel === "critical").map((decision) => `负责人确认：${decision.title}`)
  ];
  const owners = result.releasePack.approvalsNeeded.length ? result.releasePack.approvalsNeeded : ["差旅管理员", "财务负责人", "客服负责人"];

  function toggleOwner(owner: string) {
    setConfirmedOwners((current) => current.includes(owner) ? current.filter((item) => item !== owner) : [...current, owner]);
  }

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className={`grid h-12 w-12 place-items-center rounded-xl ${result.releasePack.canRelease ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
            {result.releasePack.canRelease ? <ShieldCheck size={23} /> : <ShieldAlert size={23} />}
          </span>
          <div>
            <p className="text-sm font-bold text-slate-600">发布状态</p>
            <h2 className="mt-1 text-2xl font-bold text-ink">{result.releasePack.canRelease ? "可进入发布前确认" : "暂不发布，需先处理"}</h2>
            <p className="mt-2 max-w-3xl leading-7 text-slate-600">{result.releasePack.summary}</p>
          </div>
        </div>
        <span className={`rounded-full px-3 py-2 text-sm font-bold ${result.releasePack.canRelease ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
          {result.releasePack.version}
        </span>
      </div>
      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <p className="text-sm font-bold text-slate-500">需要确认</p>
          <div className="mt-3 grid gap-2">
            {(blockers.length ? blockers : ["暂无阻断项，等待发布前确认。"]).slice(0, 5).map((item) => (
              <div key={item} className="rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold leading-6 text-slate-700">
                {item}
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <p className="text-sm font-bold text-slate-500">确认人</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {owners.map((owner) => (
              <button
                key={owner}
                type="button"
                onClick={() => toggleOwner(owner)}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold ${
                  confirmedOwners.includes(owner) ? "bg-emerald-50 text-emerald-700" : "bg-sky-50 text-sky-700"
                }`}
              >
                {confirmedOwners.includes(owner) ? <CheckCircle2 size={15} /> : <ClipboardCheck size={15} />}
                {owner}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            已确认 {confirmedOwners.length}/{owners.length}。全部确认后可由管理员执行知识库更新。
          </p>
        </div>
      </div>
    </section>
  );
}
