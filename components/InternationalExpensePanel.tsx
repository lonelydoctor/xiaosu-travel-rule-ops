import { Globe2, ReceiptText } from "lucide-react";
import type { AssessmentResult } from "@/lib/types";

export function InternationalExpensePanel({ result }: { result: AssessmentResult }) {
  const conversions = result.fxConversions ?? [];

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-cyan-50 text-cyan-700">
          <Globe2 size={23} />
        </span>
        <div>
          <p className="text-sm font-bold text-cyan-700">国际票据与汇率</p>
          <h2 className="mt-1 text-2xl font-bold text-ink">海外票据按企业汇率规则换算</h2>
          <p className="mt-2 max-w-3xl leading-7 text-slate-600">
            自动识别币种、日期、税费和支付凭证，减少财务人工查汇率和退单。
          </p>
        </div>
      </div>

      {conversions.length ? (
        <div className="mt-5 grid gap-3">
          {conversions.map((item) => (
            <article key={item.id} className="rounded-xl border border-slate-200 bg-white/82 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-ink">{item.currency} {item.originalAmount}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{item.explanation}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-sm font-bold ${item.status === "configured" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                  {item.status === "configured" ? "已按政策换算" : "需确认汇率"}
                </span>
              </div>
              <div className="mt-4 grid gap-2 md:grid-cols-3">
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-bold text-slate-500">汇率日期</p>
                  <p className="mt-1 font-bold text-ink">{item.rateDate}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-bold text-slate-500">汇率来源</p>
                  <p className="mt-1 font-bold text-ink">{item.rateSource}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-bold text-slate-500">折合人民币</p>
                  <p className="mt-1 font-bold text-ink">¥{item.convertedRmb.toLocaleString("zh-CN")}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-white/82 p-4">
          <ReceiptText className="mt-1 text-slate-500" size={18} />
          <div>
            <p className="font-bold text-ink">当前服务单暂无海外票据</p>
            <p className="mt-1 text-sm leading-6 text-slate-600">上传海外 receipt、信用卡账单或外币发票后，会自动生成汇率换算和所需材料。</p>
          </div>
        </div>
      )}
    </section>
  );
}
