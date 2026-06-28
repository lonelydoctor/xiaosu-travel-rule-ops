import Link from "next/link";
import { ArrowRight, ShieldCheck, Sparkles } from "lucide-react";

export function Hero() {
  return (
    <section className="section-shell grid gap-8 py-12 lg:grid-cols-[1.05fr_.95fr] lg:py-16">
      <div className="flex flex-col justify-center">
        <div className="mb-5 inline-flex w-fit items-center gap-2 rounded-lg border border-sky-200 bg-white/70 px-3 py-2 text-sm font-medium text-sky-700">
          <Sparkles size={16} />
          企业差旅规则智能体
        </div>
        <h1 className="text-5xl font-semibold leading-tight tracking-normal text-ink md:text-6xl">
          智行天下商旅智能体
        </h1>
        <p className="mt-5 max-w-3xl text-xl leading-8 text-slate-650">
          财务录入一张差旅单，系统查航司和酒店规则，给出能不能报、缺什么材料、客服知识库要改哪一句。
        </p>
        <p className="mt-5 rounded-lg border border-slate-200 bg-white/70 p-4 text-base leading-7 text-slate-700">
          它关注差旅规则变化后的内部处理：财务怎么判断，员工补什么材料，客服知识库更新哪一句。
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            href="/verify"
            className="inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-3 text-base font-semibold text-white shadow-glass"
          >
            进入规则核验
            <ArrowRight size={18} />
          </Link>
          <Link
            href="/watchlist"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white/80 px-5 py-3 text-base font-semibold text-ink"
          >
            查看 20 个微规则
          </Link>
        </div>
      </div>
      <div className="glass rounded-lg p-5">
        <div className="rounded-lg border border-slate-200 bg-gradient-to-br from-white to-sky-50 p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">规则雷达快照</p>
              <h2 className="mt-1 text-2xl font-semibold">外部规则 → 内部动作</h2>
            </div>
            <ShieldCheck className="text-emerald-600" size={34} />
          </div>
          <div className="mt-6 grid gap-3">
            {[
              ["证据卡", "4 个来源已归档", "bg-sky-50 text-sky-700"],
              ["规则条目", "4 条结构化规则", "bg-indigo-50 text-indigo-700"],
              ["待确认", "3 项需负责人确认", "bg-amber-50 text-amber-700"],
              ["发布状态", "客服测试需先处理", "bg-rose-50 text-rose-700"]
            ].map(([label, value, klass]) => (
              <div key={label} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white/80 p-4">
                <span className="font-medium text-slate-700">{label}</span>
                <span className={`rounded-lg px-3 py-1 text-sm font-semibold ${klass}`}>{value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
