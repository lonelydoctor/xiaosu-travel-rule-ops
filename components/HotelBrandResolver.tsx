import type { AssessmentResult } from "@/lib/types";
import { Panel, RiskBadge } from "./shared";

const tierLabel: Record<string, string> = {
  economy: "经济型",
  midscale: "中端",
  upper_midscale: "中高端",
  upscale: "高端",
  luxury: "豪华",
  unknown: "待确认"
};

const statusLabel: Record<string, string> = {
  approved: "可通过",
  conditional: "条件通过",
  rejected: "不通过",
  needs_review: "需人工复核"
};

export function HotelBrandResolver({ result }: { result: AssessmentResult }) {
  const hotel = result.hotelBrandMapping;
  const decision = result.policyDecisions.find((item) => item.id === "pd-hotel");
  return (
    <Panel title="酒店品牌等级核验">
      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white/75 p-4 md:col-span-2">
          <p className="text-sm text-slate-500">酒店与集团</p>
          <h3 className="mt-2 text-xl font-semibold">{result.employeeTrip.hotelName}</h3>
          <p className="mt-2 text-slate-600">{hotel.group} · {hotel.normalizedBrand}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white/75 p-4">
          <p className="text-sm text-slate-500">子品牌等级</p>
          <h3 className="mt-2 text-xl font-semibold">{tierLabel[hotel.tier] ?? "待确认"}</h3>
          <p className="mt-2 text-slate-600">按子品牌、城市差标和入住日期判断</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white/75 p-4">
          <p className="text-sm text-slate-500">城市差标</p>
          <h3 className="mt-2 text-xl font-semibold">人民币 {hotel.dailyRateRmb}/{hotel.cityCapRmb}</h3>
          <p className="mt-2 font-semibold">{statusLabel[decision?.status ?? "needs_review"]}</p>
          <div className="mt-2"><RiskBadge risk={decision?.riskLevel ?? "unknown"} /></div>
        </div>
      </div>
      <p className="mt-4 rounded-lg bg-emerald-50 p-4 text-emerald-800">{decision?.explanation}</p>
    </Panel>
  );
}
