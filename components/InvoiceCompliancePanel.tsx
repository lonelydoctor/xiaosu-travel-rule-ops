"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, Loader2, ReceiptText, RotateCcw } from "lucide-react";
import type { AssessmentResult, InvoiceComplianceResult } from "@/lib/types";

const statusCopy: Record<InvoiceComplianceResult["overallStatus"], { label: string; className: string }> = {
  pass: { label: "材料可继续提交", className: "bg-emerald-50 text-emerald-700" },
  needs_review: { label: "需要补充或确认", className: "bg-amber-50 text-amber-700" },
  failed: { label: "不建议报销", className: "bg-rose-50 text-rose-700" }
};

const findingCopy = {
  pass: "bg-emerald-50 text-emerald-700",
  needs_review: "bg-amber-50 text-amber-700",
  failed: "bg-rose-50 text-rose-700"
};

export function InvoiceCompliancePanel({
  result,
  uploadedDocuments
}: {
  result: AssessmentResult;
  uploadedDocuments: string[];
}) {
  const [checking, setChecking] = useState(false);
  const [invoiceResult, setInvoiceResult] = useState<InvoiceComplianceResult | null>(null);
  const payloadKey = useMemo(
    () => `${result.employeeTrip.fareClass}-${result.employeeTrip.hotelPriceRmb}-${uploadedDocuments.join("|")}-${result.policyDecisions.map((item) => `${item.id}:${item.status}`).join("|")}`,
    [result.employeeTrip.fareClass, result.employeeTrip.hotelPriceRmb, result.policyDecisions, uploadedDocuments]
  );

  async function runCheck() {
    setChecking(true);
    try {
      const response = await fetch("/api/invoice-check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          employeeTrip: result.employeeTrip,
          uploadedDocuments,
          policyDecisions: result.policyDecisions
        })
      });
      const data = await response.json();
      setInvoiceResult(data.result as InvoiceComplianceResult);
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    void runCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payloadKey]);

  const status = invoiceResult ? statusCopy[invoiceResult.overallStatus] : statusCopy.needs_review;

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <ReceiptText size={24} />
          </span>
          <div>
            <p className="text-sm font-bold text-emerald-700">发票与材料核验</p>
            <h2 className="mt-1 text-2xl font-bold text-ink">自动识别是否符合报销规定</h2>
            <p className="mt-2 max-w-3xl leading-7 text-slate-600">
              根据当前服务单、票据解析结果和规则判断，告诉员工哪些费用可继续提交、哪些材料还缺、哪些项目需要负责人确认。
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={runCheck}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2 text-sm font-bold text-emerald-800"
        >
          {checking ? <Loader2 className="animate-spin" size={17} /> : <RotateCcw size={17} />}
          重新核验
        </button>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[.75fr_1.25fr]">
        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-bold text-slate-500">本次票据结论</p>
            <span className={`rounded-full px-3 py-1 text-sm font-bold ${status.className}`}>{status.label}</span>
          </div>
          <div className="mt-4 grid gap-3">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs font-bold text-slate-500">已解析材料</p>
              <p className="mt-1 text-2xl font-bold text-ink">{invoiceResult?.parsedDocuments.length ?? 0} 份</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs font-bold text-slate-500">待补材料</p>
              <p className="mt-1 text-lg font-bold text-ink">
                {invoiceResult?.missingDocuments.length ? invoiceResult.missingDocuments.join("、") : "暂无"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs font-bold text-slate-500">写回 OA</p>
              <p className="mt-1 font-bold text-ink">
                {invoiceResult?.oaWriteback.status === "ready" ? "可写入审批意见" : "等待负责人确认"}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-3">
          {(invoiceResult?.findings ?? []).map((finding) => (
            <div key={finding.id} className="rounded-xl border border-slate-200 bg-white/82 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  {finding.status === "pass" ? <CheckCircle2 className="mt-1 text-emerald-600" size={18} /> : <AlertTriangle className="mt-1 text-amber-600" size={18} />}
                  <div>
                    <p className="font-bold text-ink">{finding.title}</p>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{finding.reason}</p>
                  </div>
                </div>
                <span className={`rounded-full px-2 py-1 text-xs font-bold ${findingCopy[finding.status]}`}>
                  {finding.status === "pass" ? "通过" : finding.status === "failed" ? "不通过" : "待确认"}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold text-slate-500">
                <span className="rounded-full bg-slate-50 px-2 py-1">负责人：{finding.reviewerRole}</span>
                <span className="rounded-full bg-slate-50 px-2 py-1">下一步：{finding.requiredAction}</span>
              </div>
            </div>
          ))}

          {invoiceResult?.parsedDocuments.length ? (
            <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-500">
                <FileText size={16} />
                大模型解析字段样例
              </div>
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                {invoiceResult.parsedDocuments.slice(0, 4).map((document) => (
                  <div key={document.id} className="rounded-lg bg-slate-50 p-3">
                    <p className="font-bold text-ink">{document.fileName}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {document.issuer} · {document.amountRmb ? `人民币 ${document.amountRmb}` : "证明材料"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
