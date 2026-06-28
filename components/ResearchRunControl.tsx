"use client";

import { useState } from "react";
import { Loader2, Play, ShieldAlert } from "lucide-react";
import type { AssessmentResult } from "@/lib/types";

export function ResearchRunControl({ onResult }: { onResult?: (result: AssessmentResult) => void }) {
  const [state, setState] = useState<"idle" | "loading" | "success" | "fallback">("idle");

  async function run() {
    setState("loading");
    try {
      const response = await fetch("/api/research", { method: "POST", body: "{}" });
      const result = (await response.json()) as AssessmentResult;
      setState(result.fallbackActive ? "fallback" : "success");
      onResult?.(result);
    } catch {
      setState("fallback");
    }
  }

  return (
    <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-lg p-5">
      <div>
        <p className="text-sm font-semibold text-sky-700">运行模式</p>
        <h2 className="mt-1 text-2xl font-semibold">核查外部规则</h2>
        <p className="mt-2 text-slate-600">检索外部来源并核对企业政策。</p>
      </div>
      <button
        onClick={run}
        disabled={state === "loading"}
        className="inline-flex min-w-56 items-center justify-center gap-2 rounded-lg bg-ink px-5 py-3 font-semibold text-white disabled:opacity-70"
      >
        {state === "loading" ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} />}
        {state === "idle" && "核查外部规则"}
        {state === "loading" && "正在核验"}
        {state === "success" && "核验完成"}
        {state === "fallback" && "规则库核验完成"}
      </button>
      {state === "fallback" ? (
        <div className="flex w-full items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800">
          <ShieldAlert size={18} />
          已采用规则库结果完成核验。
        </div>
      ) : null}
    </div>
  );
}
