"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, ClipboardCheck, FileText, ShieldAlert } from "lucide-react";
import { loadStoredServiceCase, type StoredServiceCase } from "@/lib/client/serviceCaseStore";
import { DisruptionEvidencePack } from "./DisruptionEvidencePack";

function getMissingDocuments(state: StoredServiceCase) {
  return (state.result?.expenseEvidencePack.required_documents ?? [])
    .filter((item) => item.startsWith("需补齐"))
    .map((item) => item.replace(/^需补齐：?/, ""));
}

function EmptyCurrentCase({ state }: { state: StoredServiceCase | null }) {
  return (
    <section className="surface-card rounded-2xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-amber-50 text-amber-700">
            <ShieldAlert size={23} />
          </span>
          <div>
            <p className="text-sm font-bold text-amber-800">材料清单待生成</p>
            <h1 className="mt-1 text-3xl font-bold text-ink">
              {state?.status === "needs_recheck" ? "服务单已变更，请重新核验" : "请先完成差旅规则核验"}
            </h1>
            <p className="mt-3 max-w-3xl leading-7 text-slate-600">
              材料清单需要读取当前行程、上传文件和航班异常判断。完成核验后，这里会显示当前单的已上传材料、待补材料和负责人。
            </p>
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

export function EmployeeExpensePackCurrent() {
  const [state, setState] = useState<StoredServiceCase | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setState(loadStoredServiceCase());
    setLoaded(true);
  }, []);

  const missingDocuments = useMemo(() => (state ? getMissingDocuments(state) : []), [state]);

  if (!loaded) {
    return (
      <section className="surface-card rounded-2xl p-6">
        <p className="font-bold text-slate-600">正在读取当前材料清单...</p>
      </section>
    );
  }

  if (state?.status !== "complete" || !state.result) {
    return <EmptyCurrentCase state={state} />;
  }

  const result = state.result;
  const uploadedDocuments = state.draft.uploadedDocuments;
  const reviewers = result.policyDecisions
    .filter((decision) => decision.humanReviewRequired)
    .map((decision) => decision.reviewerRole);

  return (
    <div className="grid gap-5">
      <section className="surface-card rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-sky-700">当前服务单材料清单</p>
            <h1 className="mt-1 text-3xl font-bold text-ink">
              {missingDocuments.length ? "仍有材料待补齐" : "关键材料已上传"}
            </h1>
            <p className="mt-2 leading-7 text-slate-600">
              {result.employeeTrip.flightNo} / {result.employeeTrip.fareClass} 舱，酒店 {result.employeeTrip.hotelPriceRmb} 元/晚。
            </p>
          </div>
          <span className={`rounded-full px-3 py-2 text-sm font-bold ${
            missingDocuments.length ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
          }`}
          >
            {uploadedDocuments.length} 份材料已上传
          </span>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
            <div className="flex items-center gap-2 font-bold text-ink">
              <FileText size={18} />
              已上传材料
            </div>
            <div className="mt-3 grid gap-2">
              {uploadedDocuments.map((document) => (
                <div key={document} className="rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">
                  {document}
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
            <div className="flex items-center gap-2 font-bold text-ink">
              {missingDocuments.length ? <ShieldAlert size={18} /> : <CheckCircle2 size={18} />}
              待补材料
            </div>
            <div className="mt-3 grid gap-2">
              {(missingDocuments.length ? missingDocuments : ["暂无同类缺件，进入费用责任归因确认"]).map((document) => (
                <div key={document} className="rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">
                  {document}
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
            <div className="flex items-center gap-2 font-bold text-ink">
              <ClipboardCheck size={18} />
              下一步
            </div>
            <div className="mt-3 grid gap-2">
              {(missingDocuments.length
                ? missingDocuments.map((document) => `补充${document}`)
                : [`等待${Array.from(new Set(reviewers)).join("、") || "财务审核"}确认`, "提交 OA 报销单"]
              ).map((action) => (
                <div key={action} className="rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">
                  {action}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <DisruptionEvidencePack result={result} />
    </div>
  );
}
