import { Building2, CheckCircle2, MapPin } from "lucide-react";
import type { AssessmentResult, HotelAlternative } from "@/lib/types";

const tierCopy: Record<HotelAlternative["brandTier"], string> = {
  economy: "经济型",
  midscale: "中端",
  upper_midscale: "中高端",
  upscale: "高端",
  luxury: "豪华",
  unknown: "待确认"
};

const statusCopy: Record<HotelAlternative["status"], string> = {
  recommended: "推荐",
  needs_review: "需确认",
  not_recommended: "不建议"
};

function fallbackAlternatives(result: AssessmentResult): HotelAlternative[] {
  const cap = result.hotelBrandMapping.cityCapRmb || 600;
  return [
    {
      id: "fallback-current-hotel",
      hotelName: result.employeeTrip.hotelName,
      brandTier: result.hotelBrandMapping.tier,
      city: result.employeeTrip.toCity,
      district: "南山区",
      nightlyRateRmb: result.employeeTrip.hotelPriceRmb,
      cityCapRmb: cap,
      distanceKm: 1.6,
      cancellationPolicy: "按订单条款执行",
      status: result.employeeTrip.hotelPriceRmb <= cap ? "recommended" : "needs_review",
      reason: result.employeeTrip.hotelPriceRmb <= cap ? "当前价格未超过城市差标。" : "当前价格超过城市差标，需要补充满房、会展或审批证明。",
      requiredEvidence: ["酒店订单", "住宿发票"]
    }
  ];
}

export function HotelAlternativePanel({ result }: { result: AssessmentResult }) {
  const hotels = result.hotelAlternatives?.length ? result.hotelAlternatives : fallbackAlternatives(result);

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
          <Building2 size={23} />
        </span>
        <div>
          <p className="text-sm font-bold text-indigo-700">协议酒店替代建议</p>
          <h2 className="mt-1 text-2xl font-bold text-ink">品牌容易误判时，给员工可选酒店</h2>
          <p className="mt-2 max-w-3xl leading-7 text-slate-600">
            按子品牌等级、城市差标、距离和取消政策，给出合规替代项，减少平台外散订。
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {hotels.slice(0, 3).map((hotel) => (
          <article key={hotel.id} className="rounded-xl border border-slate-200 bg-white/82 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-bold text-ink">{hotel.hotelName}</p>
                <p className="mt-1 text-sm text-slate-500">{tierCopy[hotel.brandTier]} · {hotel.district}</p>
              </div>
              <span className={`rounded-full px-2 py-1 text-xs font-bold ${
                hotel.status === "recommended" ? "bg-emerald-50 text-emerald-700" : hotel.status === "needs_review" ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"
              }`}
              >
                {statusCopy[hotel.status]}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-bold text-slate-500">价格</p>
                <p className="mt-1 font-bold text-ink">¥{hotel.nightlyRateRmb}/晚</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-bold text-slate-500">差标</p>
                <p className="mt-1 font-bold text-ink">¥{hotel.cityCapRmb}/晚</p>
              </div>
            </div>
            <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
              <MapPin size={15} />
              距客户地点约 {hotel.distanceKm} 公里
            </p>
            <p className="mt-3 text-sm leading-6 text-slate-600">{hotel.reason}</p>
            <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
              <CheckCircle2 size={16} />
              {hotel.cancellationPolicy}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
