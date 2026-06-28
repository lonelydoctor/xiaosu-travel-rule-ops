"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Loader2, Play, ShieldAlert } from "lucide-react";
import type { RegressionTest } from "@/lib/types";

export function RegressionTestTable({ tests }: { tests: RegressionTest[] }) {
  const [runState, setRunState] = useState<"idle" | "running" | "complete">("idle");
  const failingCount = useMemo(
    () => tests.filter((test) => test.blockRelease || test.status === "failing").length,
    [tests]
  );

  async function runTests() {
    setRunState("running");
    await new Promise((resolve) => setTimeout(resolve, 520));
    setRunState("complete");
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white/75">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
        <div>
          <p className="text-sm font-bold text-slate-500">智能客服回归测试</p>
          <h3 className="mt-1 text-lg font-bold text-ink">
            {failingCount ? `${failingCount} 条测试需先处理` : "测试通过，等待发布前确认"}
          </h3>
        </div>
        <button
          type="button"
          onClick={runTests}
          disabled={runState === "running"}
          className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-bold text-sky-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {runState === "running" ? <Loader2 className="animate-spin" size={16} /> : runState === "complete" ? <CheckCircle2 size={16} /> : <Play size={16} />}
          {runState === "running" ? "运行中" : runState === "complete" ? "已运行" : "运行测试"}
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[840px] border-collapse text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="p-3">测试问题</th>
              <th className="p-3">旧答案风险</th>
              <th className="p-3">期望答案</th>
              <th className="p-3">失败原因</th>
              <th className="p-3">发布状态</th>
            </tr>
          </thead>
          <tbody>
            {tests.map((test) => {
              const blocked = test.blockRelease || test.status === "failing";
              return (
                <tr key={test.id} className="border-t border-slate-200 align-top">
                  <td className="p-3 font-medium">{test.question}</td>
                  <td className="p-3 text-rose-800">{test.old_answer}</td>
                  <td className="p-3 text-emerald-800">{test.expected_answer}</td>
                  <td className="p-3 text-slate-600">
                    {blocked ? test.failureMode ?? "需要负责人确认测试口径" : "无"}
                  </td>
                  <td className="p-3">
                    <span className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 font-semibold ${
                      blocked ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
                    }`}
                    >
                      {blocked ? <ShieldAlert size={14} /> : <CheckCircle2 size={14} />}
                      {blocked ? "需先处理" : "通过"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
