import airportStatusSamples from "@/data/mock/airport_status_samples.json";
import offPlatformCases from "@/data/mock/off_platform_cases.json";
import type {
  AirportRiskAssessment,
  DisruptionEmergencyPlan,
  EmployeeTrip,
  FxConversionResult,
  HotelAlternative,
  OffPlatformRemediationChecklist,
  PolicyDecision,
  RiskLevel,
  TravelReminder,
  UploadedDocument,
  VoucherVerificationResult
} from "@/lib/types";

type AirportStatusSample = {
  id: string;
  airport: string;
  airportCode: string;
  terminal: string;
  carrier: string;
  recommendedArrivalMinutesBeforeDeparture: number;
  checkinCounter: string;
  riskLevel: RiskLevel;
  status: AirportRiskAssessment["status"];
  reminders: string[];
  requiredEvidence: string[];
  sourceRuleIds: string[];
};

type OffPlatformCase = {
  id: string;
  exceptionReason: string;
  triggerKeywords: string[];
  requiredItems: string[];
};

function normalizeText(value = "") {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

function documentName(input: string | UploadedDocument) {
  return typeof input === "string" ? input : input.name;
}

function combinedDocumentText(uploadedDocuments: Array<string | UploadedDocument>) {
  return uploadedDocuments
    .map((document) =>
      typeof document === "string" ? document : `${document.name} ${document.category} ${document.parsed ? "parsed" : ""}`
    )
    .join(" ");
}

function includesAny(text: string, keywords: string[]) {
  const normalized = normalizeText(text);
  return keywords.some((keyword) => normalized.includes(normalizeText(keyword)));
}

function decisionById(policyDecisions: PolicyDecision[], id: string) {
  return policyDecisions.find((decision) => decision.id === id);
}

function decisionReminderStatus(decision?: PolicyDecision): TravelReminder["status"] {
  if (!decision) return "attention";
  if (decision.status === "rejected") return "blocked";
  if (decision.status === "needs_review") return "attention";
  return "ready";
}

function matchedRuleIds(decision?: PolicyDecision) {
  return decision?.matchedRuleAtomIds ?? [];
}

function scoreAirportSample(sample: AirportStatusSample, trip: EmployeeTrip) {
  const airportText = normalizeText(`${sample.airport} ${sample.airportCode} ${sample.terminal}`);
  const cityText = normalizeText(`${trip.fromCity} ${trip.toCity}`);
  const explicitAirports = [trip.departureAirport, trip.arrivalAirport].filter(Boolean).map((item) => normalizeText(item));
  let score = sample.carrier === trip.airline ? 1 : 0;
  if (explicitAirports.some((airport) => airport && (airportText.includes(airport) || airport.includes(airportText)))) score += 5;
  if (airportText.includes(normalizeText(trip.toCity))) score += 3;
  if (airportText.includes(normalizeText(trip.fromCity))) score += 2;
  if (cityText.includes(normalizeText(sample.airportCode))) score += 1;
  return score;
}

export function buildAirportRisk(trip: EmployeeTrip): AirportRiskAssessment {
  const samples = airportStatusSamples as AirportStatusSample[];
  const sample =
    [...samples].sort((left, right) => scoreAirportSample(right, trip) - scoreAirportSample(left, trip))[0] ?? samples[0];

  if (!sample) {
    return {
      id: "airport-risk-unknown",
      airport: trip.arrivalAirport ?? trip.departureAirport ?? trip.toCity,
      terminal: trip.arrivalTerminal ?? trip.departureTerminal ?? "待确认",
      riskLevel: "unknown",
      status: "needs_confirmation",
      reminders: ["出发前查询机场、航司或平台实时航班状态"],
      requiredEvidence: ["机场/航司实时截图", "平台提醒记录"],
      sourceRuleIds: [],
      ownerRole: "客服运营"
    };
  }

  return {
    id: `airport-risk-${sample.id}`,
    airport: sample.airport,
    terminal: trip.arrivalTerminal ?? trip.departureTerminal ?? sample.terminal,
    riskLevel: sample.riskLevel,
    status: sample.status,
    reminders: [
      ...sample.reminders,
      `建议至少提前 ${sample.recommendedArrivalMinutesBeforeDeparture} 分钟到达，关注 ${sample.checkinCounter}。`
    ],
    requiredEvidence: sample.requiredEvidence,
    sourceRuleIds: sample.sourceRuleIds,
    ownerRole: "客服运营"
  };
}

function itemEvidenceKeywords(itemName: string) {
  if (itemName.includes("例外")) return ["例外原因", "原因说明", "满房", "不可订", "系统故障"];
  if (itemName.includes("审批")) return ["审批", "approval", "负责人同意"];
  if (itemName.includes("不可用")) return ["不可用", "不可订", "TMC", "平台故障", "系统故障", "满房", "无房"];
  if (itemName.includes("比价")) return ["比价", "同日价格", "price comparison", "截图"];
  if (itemName.includes("订单")) return ["订单", "order", "预订确认"];
  if (itemName.includes("付款")) return ["付款", "支付", "payment", "信用卡", "credit card"];
  if (itemName.includes("发票")) return ["发票", "invoice", "receipt"];
  return [itemName];
}

export function buildOffPlatformRemediation({
  trip,
  uploadedDocuments,
  question,
  policyDecisions = []
}: {
  trip: EmployeeTrip;
  uploadedDocuments: Array<string | UploadedDocument>;
  question?: string;
  policyDecisions?: PolicyDecision[];
}): OffPlatformRemediationChecklist {
  const caseData = (offPlatformCases as OffPlatformCase[])[0];
  const sourceText = `${question ?? ""} ${combinedDocumentText(uploadedDocuments)} ${trip.bookingChannel ?? ""}`;
  const offPlatformDecision = decisionById(policyDecisions, "pd-off-platform");
  const triggered =
    trip.bookingChannel === "off_platform" ||
    offPlatformDecision?.status === "needs_review" ||
    includesAny(sourceText, caseData.triggerKeywords);

  if (!triggered) {
    return {
      id: `${caseData.id}-remediation`,
      status: "not_needed",
      exceptionReason: "未识别平台外散订或线下补救场景。",
      items: [],
      nextAction: "按平台内预订和常规报销流程继续。",
      ownerRole: "财务审核"
    };
  }

  const items = caseData.requiredItems.map((name) => ({
    name,
    status: includesAny(sourceText, itemEvidenceKeywords(name)) ? "ready" as const : "missing" as const,
    required: true
  }));
  const missingItems = items.filter((item) => item.status === "missing");

  return {
    id: `${caseData.id}-remediation`,
    status: missingItems.length ? "missing_evidence" : "ready_for_review",
    exceptionReason: caseData.exceptionReason,
    items,
    nextAction: missingItems.length
      ? `补充${missingItems.map((item) => item.name).join("、")}后再进入财务复核。`
      : "材料已满足补救合规清单，可进入财务复核。",
    ownerRole: "财务审核"
  };
}

export function buildTravelReminders({
  trip,
  policyDecisions,
  airportRisk,
  disruptionEmergencyPlan,
  hotelAlternatives,
  offPlatformRemediation,
  fxConversions,
  voucherVerification
}: {
  trip: EmployeeTrip;
  uploadedDocuments: UploadedDocument[];
  policyDecisions: PolicyDecision[];
  airportRisk: AirportRiskAssessment;
  disruptionEmergencyPlan: DisruptionEmergencyPlan;
  hotelAlternatives: HotelAlternative[];
  offPlatformRemediation: OffPlatformRemediationChecklist;
  fxConversions: FxConversionResult[];
  voucherVerification: VoucherVerificationResult[];
}): TravelReminder[] {
  const cabin = decisionById(policyDecisions, "pd-cabin");
  const hotel = decisionById(policyDecisions, "pd-hotel");
  const disruption = decisionById(policyDecisions, "pd-disruption");
  const international = decisionById(policyDecisions, "pd-international");
  const verifiedVoucherCount = voucherVerification.filter((item) => item.status === "verified").length;

  const reminders: TravelReminder[] = [
    {
      id: "travel-reminder-cabin",
      title: "出行前确认机票舱位与改签材料",
      category: "pre_trip",
      status: decisionReminderStatus(cabin),
      riskLevel: cabin?.riskLevel ?? "medium",
      reason: cabin?.explanation ?? `${trip.airline} ${trip.fareClass} 舱需结合企业政策确认。`,
      nextAction: cabin?.requiredActions[0] ?? "保留电子客票行程单和票价规则截图。",
      ownerRole: cabin?.reviewerRole ?? "财务审核",
      linkedDecisionIds: ["pd-cabin"],
      linkedRuleAtomIds: matchedRuleIds(cabin)
    },
    {
      id: "travel-reminder-airport",
      title: "出发前确认机场柜台、登机口和到达时间",
      category: "airport",
      status: airportRisk.status === "normal" ? "ready" : "attention",
      riskLevel: airportRisk.riskLevel,
      reason: airportRisk.reminders.join("；"),
      nextAction: airportRisk.requiredEvidence[0] ?? "查询机场/航司实时信息。",
      ownerRole: airportRisk.ownerRole,
      linkedDecisionIds: ["pd-airport"],
      linkedRuleAtomIds: airportRisk.sourceRuleIds
    },
    {
      id: "travel-reminder-hotel",
      title: "核对协议酒店、城市差标和替代酒店证据",
      category: "hotel",
      status: hotelAlternatives.some((item) => item.status === "recommended") ? decisionReminderStatus(hotel) : "attention",
      riskLevel: hotel?.riskLevel ?? "medium",
      reason: hotel?.explanation ?? "酒店需按子品牌、价格和城市差标判断。",
      nextAction: hotel?.requiredActions[0] ?? "保留入住日价格截图。",
      ownerRole: hotel?.reviewerRole ?? "差旅管理员",
      linkedDecisionIds: ["pd-hotel", "pd-contracted-hotel"],
      linkedRuleAtomIds: matchedRuleIds(hotel)
    },
    {
      id: "travel-reminder-disruption-materials",
      title: "航班异常材料包",
      category: "materials",
      status: disruptionEmergencyPlan.status === "ready_for_review" ? "ready" : "blocked",
      riskLevel: disruption?.riskLevel ?? "high",
      reason: disruptionEmergencyPlan.reason,
      nextAction: disruptionEmergencyPlan.requiredDocuments.find((item) => item.status === "missing")?.name
        ? `补充${disruptionEmergencyPlan.requiredDocuments.filter((item) => item.status === "missing").map((item) => item.name).join("、")}`
        : "归档航司证明、公告、改签记录和费用凭证。",
      ownerRole: disruption?.reviewerRole ?? "财务审核",
      linkedDecisionIds: ["pd-disruption"],
      linkedRuleAtomIds: matchedRuleIds(disruption)
    },
    {
      id: "travel-reminder-voucher",
      title: "电子凭证真实性与归档",
      category: "exception",
      status: voucherVerification.some((item) => item.status !== "verified") ? "attention" : "ready",
      riskLevel: voucherVerification.some((item) => item.status !== "verified") ? "high" : "low",
      reason: verifiedVoucherCount
        ? `已核验 ${verifiedVoucherCount} 份电子凭证，仍需防止重复报销。`
        : "未匹配到可自动查验的电子凭证样本。",
      nextAction: voucherVerification.find((item) => item.status !== "verified")?.nextAction ?? "将核验结论写回 OA 费用行。",
      ownerRole: "财务审核",
      linkedDecisionIds: ["pd-materials"],
      linkedRuleAtomIds: matchedRuleIds(decisionById(policyDecisions, "pd-materials"))
    }
  ];

  if (offPlatformRemediation.status !== "not_needed") {
    reminders.push({
      id: "travel-reminder-off-platform",
      title: "平台外散订补救材料",
      category: "exception",
      status: offPlatformRemediation.status === "ready_for_review" ? "ready" : "attention",
      riskLevel: "high",
      reason: offPlatformRemediation.exceptionReason,
      nextAction: offPlatformRemediation.nextAction,
      ownerRole: offPlatformRemediation.ownerRole,
      linkedDecisionIds: ["pd-off-platform"],
      linkedRuleAtomIds: matchedRuleIds(decisionById(policyDecisions, "pd-off-platform"))
    });
  }

  if (fxConversions.length || international?.status === "needs_review") {
    reminders.push({
      id: "travel-reminder-international",
      title: "国际差旅票据汇率",
      category: "international",
      status: fxConversions.every((item) => item.status === "configured") && fxConversions.length ? "ready" : "attention",
      riskLevel: international?.riskLevel ?? "high",
      reason: fxConversions.length
        ? fxConversions.map((item) => `${item.currency} ${item.originalAmount} 按 ${item.rate} 折算为 ${item.convertedRmb} 元`).join("；")
        : international?.explanation ?? "海外票据需确认企业汇率口径。",
      nextAction: fxConversions[0]?.requiredDocuments[0] ?? "上传海外票据和付款证明。",
      ownerRole: international?.reviewerRole ?? "财务审核",
      linkedDecisionIds: ["pd-international"],
      linkedRuleAtomIds: matchedRuleIds(international)
    });
  }

  return reminders;
}
