import { AlertTriangle, Building2, CheckCircle2, Clock3, MapPin, PlaneTakeoff } from "lucide-react";
import type { AssessmentResult, RiskLevel, TravelReminder } from "@/lib/types";
import { RiskBadge } from "./shared";

const statusCopy: Record<TravelReminder["status"], { label: string; className: string; icon: typeof CheckCircle2 }> = {
  ready: { label: "已满足", className: "bg-emerald-50 text-emerald-700", icon: CheckCircle2 },
  attention: { label: "需注意", className: "bg-amber-50 text-amber-700", icon: AlertTriangle },
  blocked: { label: "需先处理", className: "bg-rose-50 text-rose-700", icon: AlertTriangle }
};

function riskFromDecision(result: AssessmentResult, decisionId: string): RiskLevel {
  return result.policyDecisions.find((decision) => decision.id === decisionId)?.riskLevel ?? "medium";
}

function fallbackReminders(result: AssessmentResult): TravelReminder[] {
  const cabin = result.policyDecisions.find((decision) => decision.id === "pd-cabin");
  const hotel = result.policyDecisions.find((decision) => decision.id === "pd-hotel");
  const disruption = result.policyDecisions.find((decision) => decision.id === "pd-disruption");
  return [
    {
      id: "fallback-cabin",
      title: "出行前确认机票舱位",
      category: "pre_trip",
      status: cabin?.status === "rejected" ? "blocked" : cabin?.humanReviewRequired ? "attention" : "ready",
      riskLevel: riskFromDecision(result, "pd-cabin"),
      reason: cabin?.explanation ?? "根据企业差旅政策核对当前舱位。",
      nextAction: cabin?.requiredActions[0] ?? "保留电子客票行程单。",
      ownerRole: cabin?.reviewerRole ?? "财务审核",
      linkedDecisionIds: ["pd-cabin"],
      linkedRuleAtomIds: cabin?.matchedRuleAtomIds ?? []
    },
    {
      id: "fallback-hotel",
      title: "确认酒店品牌和城市差标",
      category: "hotel",
      status: hotel?.status === "rejected" ? "blocked" : hotel?.humanReviewRequired ? "attention" : "ready",
      riskLevel: riskFromDecision(result, "pd-hotel"),
      reason: hotel?.explanation ?? "按子品牌定位、城市价格和员工级别共同判断。",
      nextAction: hotel?.requiredActions[0] ?? "保留酒店订单和住宿发票。",
      ownerRole: hotel?.reviewerRole ?? "差旅管理员",
      linkedDecisionIds: ["pd-hotel"],
      linkedRuleAtomIds: hotel?.matchedRuleAtomIds ?? []
    },
    {
      id: "fallback-disruption",
      title: "航班异常材料准备",
      category: "materials",
      status: disruption?.status === "approved" ? "ready" : "attention",
      riskLevel: riskFromDecision(result, "pd-disruption"),
      reason: disruption?.explanation ?? "异常改签、延住和打车需要证明责任归因。",
      nextAction: disruption?.requiredActions[0] ?? "补齐航延证明和特殊处理公告。",
      ownerRole: disruption?.reviewerRole ?? "财务复核",
      linkedDecisionIds: ["pd-disruption"],
      linkedRuleAtomIds: disruption?.matchedRuleAtomIds ?? []
    }
  ];
}

export function TravelReadinessPanel({ result }: { result: AssessmentResult }) {
  const reminders = result.travelReminders?.length ? result.travelReminders : fallbackReminders(result);
  const airport = result.airportRisk;

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-sky-50 text-sky-700">
            <PlaneTakeoff size={23} />
          </span>
          <div>
            <p className="text-sm font-bold text-sky-700">行前规则提醒</p>
            <h2 className="mt-1 text-2xl font-bold text-ink">出发前先看能不能走、要带什么材料</h2>
            <p className="mt-2 max-w-3xl leading-7 text-slate-600">
              员工不需要理解舱位、差标和航变责任规则，只看当前服务单对应的提醒和负责人。
            </p>
          </div>
        </div>
        <span className="rounded-full bg-white px-3 py-2 text-sm font-bold text-slate-600">
          {result.employeeTrip.fromCity} → {result.employeeTrip.toCity}
        </span>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[1.15fr_.85fr]">
        <div className="grid gap-3">
          {reminders.map((reminder) => {
            const status = statusCopy[reminder.status];
            const Icon = status.icon;
            return (
              <article key={reminder.id} className="rounded-xl border border-slate-200 bg-white/82 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Icon className={reminder.status === "ready" ? "mt-1 text-emerald-600" : "mt-1 text-amber-600"} size={18} />
                    <div>
                      <p className="font-bold text-ink">{reminder.title}</p>
                      <p className="mt-1 text-sm leading-6 text-slate-600">{reminder.reason}</p>
                    </div>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${status.className}`}>{status.label}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <RiskBadge risk={reminder.riskLevel} />
                  <span className="rounded-lg bg-slate-50 px-3 py-1 text-sm font-bold text-slate-600">下一步：{reminder.nextAction}</span>
                  <span className="rounded-lg bg-slate-50 px-3 py-1 text-sm font-bold text-slate-600">负责人：{reminder.ownerRole}</span>
                </div>
              </article>
            );
          })}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <div className="flex items-center gap-2">
            <MapPin className="text-sky-700" size={18} />
            <p className="font-bold text-ink">机场和值机提醒</p>
          </div>
          {airport ? (
            <div className="mt-4 grid gap-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-sm font-bold text-slate-500">机场/航站楼</p>
                <p className="mt-1 text-lg font-bold text-ink">{airport.airport} · {airport.terminal}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <RiskBadge risk={airport.riskLevel} />
                <span className="rounded-lg bg-sky-50 px-3 py-1 text-sm font-bold text-sky-700">状态：{airport.status === "normal" ? "正常" : airport.status === "watch" ? "持续关注" : "需要确认"}</span>
              </div>
              <div className="grid gap-2">
                {airport.reminders.map((item) => (
                  <div key={item} className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-700">
                    <Clock3 className="mt-1 shrink-0 text-slate-500" size={15} />
                    {item}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-600">
              当前服务单未命中特定机场变更公告。系统仍会在运行规则核验时检查航站楼、值机柜台和临时交通管制。
            </div>
          )}
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-sky-50 p-3 text-sm font-semibold text-sky-800">
            <Building2 size={16} />
            可写回 OA 的行前提醒
          </div>
        </div>
      </div>
    </section>
  );
}
