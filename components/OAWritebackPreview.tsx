import { FileCheck2, Send } from "lucide-react";
import type { AssessmentResult } from "@/lib/types";

export function OAWritebackPreview({ result }: { result: AssessmentResult }) {
  const blocked = !result.releasePack.canRelease || result.humanReviewQueue.length > 0;
  const approvedCount = result.policyDecisions.filter((decision) => decision.status === "approved" || decision.status === "conditional").length;
  const reviewCount = result.policyDecisions.filter((decision) => decision.humanReviewRequired).length;

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-blue-50 text-blue-700">
            <Send size={23} />
          </span>
          <div>
            <p className="text-sm font-bold text-blue-700">OA 回写预览</p>
            <h2 className="mt-1 text-2xl font-bold text-ink">确认后写回审批意见和补件清单</h2>
          </div>
        </div>
        <span className={`rounded-full px-3 py-2 text-sm font-bold ${blocked ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
          {blocked ? "等待负责人确认" : "可写回 OA"}
        </span>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <p className="text-sm font-bold text-slate-500">可继续处理</p>
          <p className="mt-1 text-3xl font-bold text-ink">{approvedCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <p className="text-sm font-bold text-slate-500">需确认</p>
          <p className="mt-1 text-3xl font-bold text-ink">{reviewCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <p className="text-sm font-bold text-slate-500">服务单</p>
          <p className="mt-1 text-lg font-bold text-ink">{result.employeeTrip.id}</p>
        </div>
      </div>
      <div className="mt-4 rounded-xl border border-slate-200 bg-white/82 p-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-500">
          <FileCheck2 size={16} />
          审批意见草稿
        </div>
        <p className="mt-2 leading-7 text-slate-700">
          当前舱位 {result.employeeTrip.fareClass}、酒店 {result.employeeTrip.hotelPriceRmb} 元/晚已完成规则核验。
          {blocked ? " 存在需确认事项，暂不写入最终通过意见。" : " 材料齐全，可写入审批意见并同步知识库更新。"}
        </p>
      </div>
    </section>
  );
}
