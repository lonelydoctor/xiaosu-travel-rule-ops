"use client";

import { useState } from "react";
import { CheckCircle2, Send, ShieldAlert } from "lucide-react";
import type { ReleasePack } from "@/lib/types";
import { Panel } from "./shared";

export function ReleasePackSummary({ releasePack }: { releasePack: ReleasePack }) {
  const [writebackStatus, setWritebackStatus] = useState<"idle" | "ready">("idle");
  const [publishConfirmed, setPublishConfirmed] = useState(false);

  return (
    <Panel title="知识库更新与发布状态">
      <div className="rounded-lg border border-slate-200 bg-white/75 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">{releasePack.version}</p>
            <h3 className="mt-1 text-xl font-semibold">{releasePack.summary}</h3>
          </div>
          <span className={`rounded-lg px-3 py-2 text-sm font-semibold ${
            releasePack.canRelease ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
          }`}
          >
            {releasePack.canRelease ? "可进入发布前确认" : "暂不发布"}
          </span>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-sm font-semibold text-slate-500">知识库更新</p>
            <p className="mt-2 text-2xl font-semibold">{releasePack.knowledgePatchIds.length}</p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-sm font-semibold text-slate-500">客服测试</p>
            <p className="mt-2 text-2xl font-semibold">{releasePack.regressionTestIds.length}</p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-sm font-semibold text-slate-500">确认人</p>
            <p className="mt-2 text-base font-semibold">{releasePack.approvalsNeeded.join(" / ")}</p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setWritebackStatus("ready")}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-bold text-sky-800"
          >
            {writebackStatus === "ready" ? <CheckCircle2 size={17} /> : <Send size={17} />}
            {writebackStatus === "ready" ? "OA 回写预览已生成" : "生成 OA 回写预览"}
          </button>
          <button
            type="button"
            onClick={() => setPublishConfirmed(true)}
            disabled={!releasePack.canRelease}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {publishConfirmed ? <CheckCircle2 size={17} /> : <ShieldAlert size={17} />}
            {publishConfirmed ? "发布前确认已完成" : "执行发布前确认"}
          </button>
        </div>
      </div>
    </Panel>
  );
}
