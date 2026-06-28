import hotelInventorySamples from "@/data/mock/hotel_inventory_samples.json";
import internalPolicy from "@/data/mock/internal_policy.json";
import type { EmployeeTrip, HotelAlternative, HotelBrandMapping, PolicyDecision, TravelPolicy } from "@/lib/types";

type HotelInventorySample = {
  id: string;
  hotelName: string;
  brandTier: HotelBrandMapping["tier"];
  city: string;
  district: string;
  nightlyRateRmb: number;
  distanceKm: number;
  cancellationPolicy: string;
  contracted: boolean;
  inventoryStatus: "available" | "limited" | "sold_out" | "unknown";
};

const policy = internalPolicy as TravelPolicy;

const tierRank: Record<HotelBrandMapping["tier"], number> = {
  economy: 1,
  midscale: 2,
  upper_midscale: 3,
  upscale: 4,
  luxury: 5,
  unknown: 99
};

function cityCapFor(trip: EmployeeTrip) {
  return policy.cityHotelCaps[trip.toCity] ?? 600;
}

function alternativeStatus(item: HotelInventorySample, cityCapRmb: number): HotelAlternative["status"] {
  if (item.inventoryStatus === "available" && item.contracted && item.nightlyRateRmb <= cityCapRmb) return "recommended";
  if (item.inventoryStatus === "available" && item.nightlyRateRmb <= cityCapRmb && tierRank[item.brandTier] <= tierRank.midscale) {
    return "recommended";
  }
  if (item.inventoryStatus === "limited" || item.nightlyRateRmb <= cityCapRmb * 1.2) return "needs_review";
  return "not_recommended";
}

function requiredEvidence(item: HotelInventorySample, status: HotelAlternative["status"]) {
  if (status === "recommended") return ["平台可订截图", "同日价格截图", "城市差标"];
  if (item.contracted) return ["协议价不可订截图", "同日比价截图", "审批说明"];
  return ["协议酒店无房/不可订截图", "同日比价截图", "平台外预订审批说明"];
}

export function buildHotelAlternatives({
  trip,
  policyDecisions = []
}: {
  trip: EmployeeTrip;
  policyDecisions?: PolicyDecision[];
}): HotelAlternative[] {
  const cityCapRmb = cityCapFor(trip);
  const hotelDecision = policyDecisions.find((decision) => decision.id === "pd-hotel");
  const contractedDecision = policyDecisions.find((decision) => decision.id === "pd-contracted-hotel");
  const inventory = (hotelInventorySamples as HotelInventorySample[]).filter((item) => item.city === trip.toCity);
  const candidates = inventory.length ? inventory : (hotelInventorySamples as HotelInventorySample[]);

  return candidates
    .map((item) => {
      const status = alternativeStatus(item, cityCapRmb);
      const isCurrentHotel = item.hotelName === trip.hotelName;
      return {
        id: item.id,
        hotelName: item.hotelName,
        brandTier: item.brandTier,
        city: item.city,
        district: item.district,
        nightlyRateRmb: item.nightlyRateRmb,
        cityCapRmb,
        distanceKm: item.distanceKm,
        cancellationPolicy: item.cancellationPolicy,
        status,
        reason:
          status === "recommended"
            ? `${isCurrentHotel ? "当前酒店" : "替代酒店"}为协议或同档可订选项，价格 ${item.nightlyRateRmb} 元未超过 ${cityCapRmb} 元差标。`
            : status === "needs_review"
              ? `该选项库存或价格存在例外，需结合${contractedDecision?.title ?? "协议酒店异常"}材料复核。`
              : `该选项价格或等级不适合直接推荐，需参考${hotelDecision?.title ?? "酒店差标"}判断。`,
        requiredEvidence: requiredEvidence(item, status)
      };
    })
    .sort((left, right) => {
      const statusRank: Record<HotelAlternative["status"], number> = {
        recommended: 1,
        needs_review: 2,
        not_recommended: 3
      };
      return statusRank[left.status] - statusRank[right.status] || left.nightlyRateRmb - right.nightlyRateRmb;
    });
}
