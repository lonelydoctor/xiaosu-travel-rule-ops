import type { AssessmentResult } from "@/lib/types";
import { Panel, RiskBadge } from "./shared";

const cabinLabel: Record<string, string> = {
  economy: "经济舱",
  premium_economy: "超级经济舱",
  business: "公务舱",
  first: "头等舱",
  unknown: "待确认"
};

const statusLabel: Record<string, string> = {
  approved: "可通过",
  conditional: "条件通过",
  rejected: "不通过",
  needs_review: "需人工复核"
};

export function CabinClassResolver({ result }: { result: AssessmentResult }) {
  const mapping = result.cabinMapping;
  const decision = result.policyDecisions.find((item) => item.id === "pd-cabin");
  return (
    <Panel title="机票子舱位核验">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white/75 p-4">
          <p className="text-sm text-slate-500">员工机票订单</p>
          <h3 className="mt-2 text-xl font-semibold">{result.employeeTrip.airline} {result.employeeTrip.flightNo}</h3>
          <p className="mt-2 text-slate-600">字母舱位 {result.employeeTrip.fareClass} · 票价 人民币 {result.employeeTrip.ticketPriceRmb}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white/75 p-4">
          <p className="text-sm text-slate-500">物理舱位解析</p>
          <h3 className="mt-2 text-xl font-semibold">{cabinLabel[mapping.physicalCabin] ?? "待确认"}</h3>
          <p className="mt-2 text-slate-600">{mapping.fareFamily}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white/75 p-4">
          <p className="text-sm text-slate-500">审批判断</p>
          <p className="mt-2 text-xl font-semibold">{statusLabel[decision?.status ?? "needs_review"]}</p>
          <div className="mt-2"><RiskBadge risk={decision?.riskLevel ?? "unknown"} /></div>
          <p className="mt-3 text-slate-600">{decision?.explanation}</p>
        </div>
      </div>
      <p className="mt-4 rounded-lg bg-sky-50 p-4 text-sky-800">财务说明：{mapping.changeRule}</p>
    </Panel>
  );
}
