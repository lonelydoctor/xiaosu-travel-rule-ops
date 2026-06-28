import airlineKnowledge from "@/data/knowledge/airline_cabin_knowledge.json";
import airlineFeeRules from "@/data/knowledge/airline_fee_rules.json";
import airportOperationRules from "@/data/knowledge/airport_operations_rules.json";
import disruptionLiabilityRules from "@/data/knowledge/disruption_liability_rules.json";
import hotelKnowledge from "@/data/knowledge/hotel_brand_knowledge.json";
import hotelExceptionRules from "@/data/knowledge/hotel_exception_rules.json";
import contractedHotelRules from "@/data/knowledge/contracted_hotel_rules.json";
import offPlatformBookingRules from "@/data/knowledge/off_platform_booking_rules.json";
import internationalExpenseRules from "@/data/knowledge/international_expense_rules.json";
import reimbursementDocumentRules from "@/data/knowledge/reimbursement_document_rules.json";
import internalPolicy from "@/data/mock/internal_policy.json";
import { calculateROI } from "@/lib/roi";
import { shouldBlockRelease } from "@/lib/scoring";
import type {
  AgentRunTrace,
  AssessmentResult,
  CabinMapping,
  EmployeeTrip,
  EvidenceCard,
  ExpenseEvidencePack,
  HotelBrandMapping,
  KnowledgeRule,
  KnowledgePatch,
  PolicyDecision,
  RegressionTest,
  ReleasePack,
  ResearchRunInput,
  RiskLevel,
  RuleAtom,
  TravelPolicy,
  UploadedDocument
} from "@/lib/types";
import { buildDisruptionEmergencyPlan } from "./disruptionAssistant";
import { buildHotelAlternatives } from "./hotelAlternatives";
import { buildFxConversions } from "./internationalExpense";
import { mapPolicyImpact } from "./policyImpactMapper";
import { buildAirportRisk, buildOffPlatformRemediation, buildTravelReminders } from "./travelReadiness";
import { buildVoucherVerification } from "./voucherVerification";

type CabinClassKey = "basic_economy" | "economy" | "premium_economy" | "business" | "first";
type CabinKnowledge = {
  airline: string;
  aliases: string[];
  classes: Record<CabinClassKey, string[]>;
  sourceIds?: string[];
  confidence?: number;
  humanReviewRequired?: boolean;
};
type HotelKnowledge = {
  group: string;
  brand: string;
  aliases: string[];
  tier: HotelBrandMapping["tier"];
  positioning: string;
  chinaCityBenchmarksRmb: Record<string, number>;
  sourceIds?: string[];
  confidence?: number;
  humanReviewRequired?: boolean;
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

const requiredDisruptionDocs = [
  { label: "航班取消/延误证明", category: "flight_delay_proof" },
  { label: "航司特殊处理公告", category: "airline_special_handling" },
  { label: "原机票和改签记录", category: "rebooking_record" },
  { label: "延住酒店订单与发票", category: "hotel_order" },
  { label: "打车行程单与发票", category: "taxi_invoice" }
] as const;

function nowIso() {
  return new Date().toISOString();
}

function normalizeText(value = "") {
  return value.trim().toLowerCase();
}

function unique(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}

function toUploadedDocument(input: string | UploadedDocument, index: number): UploadedDocument {
  if (typeof input !== "string") return input;
  const name = input;
  const normalized = normalizeText(name);
  let category: UploadedDocument["category"] = "other";
  if (normalized.includes("客票") || normalized.includes("机票")) category = "ticket";
  if (normalized.includes("取消通知") || normalized.includes("航变") || normalized.includes("短信")) category = "flight_disruption_notice";
  if (normalized.includes("航延") || normalized.includes("延误证明") || normalized.includes("取消证明")) category = "flight_delay_proof";
  if (normalized.includes("特殊处理") || normalized.includes("退改") || normalized.includes("公告")) category = "airline_special_handling";
  if (normalized.includes("改签")) category = "rebooking_record";
  if (normalized.includes("酒店") || normalized.includes("延住") || normalized.includes("住宿")) category = "hotel_order";
  if (normalized.includes("打车") || normalized.includes("出租") || normalized.includes("网约车")) category = "taxi_invoice";
  if (normalized.includes("发票")) category = category === "other" ? "invoice" : category;
  return { id: `upload-${index + 1}`, name, category, parsed: true };
}

export function normalizeResearchInput(base: AssessmentResult, input?: ResearchRunInput): Required<Pick<ResearchRunInput, "uploadedDocuments">> & {
  employeeTrip: EmployeeTrip;
  question: string;
  runMode: "live" | "mock";
  scenarioToggles: Record<string, boolean | string | number>;
} {
  const inputTrip = input?.employeeTrip ?? {};
  const employeeTrip: EmployeeTrip = {
    ...base.employeeTrip,
    ...inputTrip,
    fareClass: String(inputTrip.fareClass ?? base.employeeTrip.fareClass).trim().toUpperCase(),
    hotelPriceRmb: Number(inputTrip.hotelPriceRmb ?? base.employeeTrip.hotelPriceRmb)
  };
  const uploadedDocuments = (input?.uploadedDocuments ?? [
    "电子客票行程单.pdf",
    "航班取消通知截图.png"
  ]).map(toUploadedDocument);
  return {
    employeeTrip,
    question: input?.question?.trim() || "请核验本次差旅的舱位、酒店和航班异常报销证据。",
    uploadedDocuments,
    runMode: input?.runMode ?? "mock",
    scenarioToggles: input?.scenarioToggles ?? {}
  };
}

function findCabinKnowledge(trip: EmployeeTrip): CabinKnowledge {
  const list = airlineKnowledge as CabinKnowledge[];
  const airline = normalizeText(trip.airline);
  return (
    list.find((item) =>
      [item.airline, ...item.aliases].some((alias) => airline.includes(normalizeText(alias)) || normalizeText(alias).includes(airline))
    ) ?? list[0]
  );
}

function resolvePhysicalCabin(trip: EmployeeTrip): CabinMapping["physicalCabin"] {
  const entry = findCabinKnowledge(trip);
  const fareClass = trip.fareClass.toUpperCase();
  if (entry.classes.economy.includes(fareClass) || entry.classes.basic_economy.includes(fareClass)) return "economy";
  if (entry.classes.premium_economy.includes(fareClass)) return "premium_economy";
  if (entry.classes.business.includes(fareClass)) return "business";
  if (entry.classes.first.includes(fareClass)) return "first";
  return "unknown";
}

export function evaluateCabinPolicy(trip: EmployeeTrip, rules: RuleAtom[], travelPolicy: TravelPolicy = policy) {
  const entry = findCabinKnowledge(trip);
  const physicalCabin = resolvePhysicalCabin(trip);
  const employeeRule = travelPolicy.employeeLevels[trip.employeeLevel] ?? travelPolicy.employeeLevels.L3;
  const allowed = employeeRule.cabinAllowed.includes(physicalCabin);
  const evidenceCardIds = ["ev-cabin-001"];
  const sourceIds = entry.sourceIds?.length ? entry.sourceIds : ["src-cz-fare-2026"];
  const confidence = physicalCabin === "unknown" ? 0.5 : entry.confidence ?? 0.7;
  const requiresReview = Boolean(entry.humanReviewRequired || confidence < 0.75);
  const riskByCabin: Record<CabinMapping["physicalCabin"], RiskLevel> = {
    economy: "medium",
    premium_economy: "high",
    business: "critical",
    first: "critical",
    unknown: "unknown"
  };

  const status: PolicyDecision["status"] =
    physicalCabin === "unknown"
      ? "needs_review"
      : allowed
        ? "conditional"
        : physicalCabin === "business" || physicalCabin === "first"
          ? "rejected"
          : "needs_review";

  const cabinText: Record<CabinMapping["physicalCabin"], string> = {
    economy: "经济舱",
    premium_economy: "超级经济舱/豪华经济舱",
    business: "公务舱",
    first: "头等舱",
    unknown: "未知舱位"
  };

  const mapping: CabinMapping = {
    airline: trip.airline,
    fareClass: trip.fareClass,
    physicalCabin,
    fareFamily: `${trip.airline} ${trip.fareClass} 舱解析为${cabinText[physicalCabin]}`,
    changeRule: allowed
      ? `${trip.fareClass} 舱属于${cabinText[physicalCabin]}，同物理舱位内改签价差可在证据完整时进入报销。`
      : `${trip.fareClass} 舱属于${cabinText[physicalCabin]}，超过 ${trip.employeeLevel} 仅允许经济舱的企业政策，需升级审批或驳回。`,
    upgradeRisk: riskByCabin[physicalCabin],
    evidenceCardIds
  };

  const rule: RuleAtom = {
    id: "ra-cabin-001",
    domain: "airline",
    title: "字母舱位先映射物理舱位",
    sourceIds,
    ruleText: `${trip.airline} ${trip.fareClass} 舱当前解析为${cabinText[physicalCabin]}；企业政策要求 ${trip.employeeLevel} 国内差旅仅允许经济舱。`,
    effectiveDate: null,
    expiryDate: null,
    applicableCarrier: trip.airline,
    applicableCity: `${trip.fromCity},${trip.toCity}`,
    applicableFareClass: trip.fareClass,
    conditions: ["国内差旅", `员工职级 ${trip.employeeLevel}`, `物理舱位 ${cabinText[physicalCabin]}`],
    exceptions: ["航班异常改签仍不得自行升至公务舱或头等舱"],
    requiredDocuments: ["电子客票行程单", "舱位/票价产品截图", "改签记录"],
    decisionImpact: "approval",
    confidence,
    riskLevel: riskByCabin[physicalCabin],
    humanReviewRequired: requiresReview,
    lastReviewedAt: "2026-06-27"
  };

  const decision: PolicyDecision = {
    id: "pd-cabin",
    title: "机票子舱位判断",
    status,
    riskLevel: riskByCabin[physicalCabin],
    explanation: allowed
      ? `${trip.fareClass} 舱被解析为${cabinText[physicalCabin]}，符合 ${trip.employeeLevel} 经济舱政策；如发生改签，需保留原票、改签记录和价差证明。`
      : `${trip.fareClass} 舱被解析为${cabinText[physicalCabin]}，不符合 ${trip.employeeLevel} 仅允许经济舱的政策；系统建议${status === "rejected" ? "驳回或补充 VP 审批" : "升级审批并补充说明"}。`,
    matchedRuleAtomIds: [rule.id],
    evidenceCardIds,
    sourceIds,
    requiredDocuments: rule.requiredDocuments,
    requiredActions: allowed
      ? ["保留原票和改签记录", "财务审核同物理舱价差", "将舱位证据卡附到报销说明"]
      : ["补充超标审批说明", "确认是否因航班异常被动改签", "不得将公务舱/头等舱按经济舱报销"],
    humanReviewRequired: requiresReview || !allowed,
    reviewerRole: status === "rejected" ? "财务负责人" : "财务审核"
  };

  return { mapping, decision, ruleAtoms: [rule, ...rules.filter((ruleItem) => ruleItem.id !== rule.id)] };
}

function findHotelKnowledge(trip: EmployeeTrip): HotelKnowledge {
  const list = hotelKnowledge as HotelKnowledge[];
  const target = normalizeText(`${trip.hotelName} ${trip.hotelGroup}`);
  return (
    list.find((item) =>
      [item.group, item.brand, ...item.aliases].some((alias) => target.includes(normalizeText(alias)))
    ) ?? list[0]
  );
}

export function evaluateHotelPolicy(trip: EmployeeTrip, rules: RuleAtom[], travelPolicy: TravelPolicy = policy) {
  const entry = findHotelKnowledge(trip);
  const employeeRule = travelPolicy.employeeLevels[trip.employeeLevel] ?? travelPolicy.employeeLevels.L3;
  const cityCapRmb = travelPolicy.cityHotelCaps[trip.toCity] ?? entry.chinaCityBenchmarksRmb[trip.toCity] ?? 600;
  const dailyRateRmb = Number(trip.hotelPriceRmb);
  const tierAllowed = tierRank[entry.tier] <= tierRank[employeeRule.hotelTierMax as HotelBrandMapping["tier"]];
  const priceAllowed = dailyRateRmb <= cityCapRmb;
  const status: PolicyDecision["status"] =
    tierAllowed && priceAllowed
      ? "conditional"
      : !tierAllowed || dailyRateRmb > cityCapRmb * 1.2
        ? "rejected"
        : "needs_review";
  const riskLevel: RiskLevel = status === "conditional" ? "medium" : status === "needs_review" ? "high" : "critical";
  const sourceIds = entry.sourceIds?.length ? entry.sourceIds : ["src-marriott-brand-2026"];
  const confidence = entry.confidence ?? 0.76;
  const requiresReview = Boolean(entry.humanReviewRequired || confidence < 0.75 || status !== "conditional");

  const mapping: HotelBrandMapping = {
    group: entry.group,
    brand: entry.brand,
    normalizedBrand: entry.aliases[0] ?? entry.brand,
    tier: entry.tier,
    city: trip.toCity,
    dailyRateRmb,
    cityCapRmb,
    allowedByPolicy: tierAllowed && priceAllowed,
    evidenceCardIds: ["ev-hotel-001"]
  };

  const rule: RuleAtom = {
    id: "ra-hotel-001",
    domain: "hotel",
    title: "酒店等级按子品牌判断",
    sourceIds,
    ruleText: `${entry.brand} 按子品牌定位为${entry.positioning}；${trip.toCity} ${trip.employeeLevel} 城市差标为 ${cityCapRmb} 元/晚，本次价格 ${dailyRateRmb} 元/晚。`,
    effectiveDate: null,
    expiryDate: null,
    applicableCity: trip.toCity,
    applicableHotelBrand: entry.brand,
    conditions: [`品牌等级 ${entry.tier}`, `城市差标 ${cityCapRmb}`, `本次价格 ${dailyRateRmb}`],
    exceptions: ["展会、旺季、协议满房或航班异常延住可进入特殊申请"],
    requiredDocuments: ["品牌矩阵来源", "入住日期价格截图", "城市差标"],
    decisionImpact: "approval",
    confidence,
    riskLevel,
    humanReviewRequired: requiresReview,
    lastReviewedAt: "2026-06-27"
  };

  const decision: PolicyDecision = {
    id: "pd-hotel",
    title: "酒店品牌与城市差标",
    status,
    riskLevel,
    explanation:
      tierAllowed && priceAllowed
        ? `${entry.brand} 按子品牌定位不应被集团名误判为豪华酒店；本次 ${dailyRateRmb} 元/晚未超过${trip.toCity} ${cityCapRmb} 元差标，可条件通过并保留价格截图。`
        : `${entry.brand} 本次 ${dailyRateRmb} 元/晚超过${trip.toCity} ${cityCapRmb} 元差标或品牌等级超过政策，需补充展会/协议满房/航班异常延住说明，必要时驳回。`,
    matchedRuleAtomIds: [rule.id],
    evidenceCardIds: ["ev-hotel-001"],
    sourceIds,
    requiredDocuments: rule.requiredDocuments,
    requiredActions:
      tierAllowed && priceAllowed
        ? ["附酒店品牌等级证据", "保留入住日期价格截图"]
        : ["补充超差标原因", "提供协议酒店满房或展会价格证据", "由差旅管理员人工复核"],
    humanReviewRequired: requiresReview,
    reviewerRole: "差旅管理员"
  };

  return { mapping, decision, ruleAtoms: [rule, ...rules.filter((ruleItem) => ruleItem.id !== rule.id)] };
}

function hasDocument(uploadedDocuments: UploadedDocument[], category: UploadedDocument["category"], label: string) {
  return uploadedDocuments.some((document) => {
    const text = normalizeText(`${document.name} ${document.category}`);
    return document.category === category || text.includes(normalizeText(label));
  });
}

export function evaluateDisruptionEvidence(
  trip: EmployeeTrip,
  uploadedDocuments: UploadedDocument[],
  rules: RuleAtom[]
) {
  const hasDisruption = Boolean(trip.disruptionReason || uploadedDocuments.some((doc) => doc.category === "flight_disruption_notice"));
  const missingDocs = hasDisruption
    ? requiredDisruptionDocs.filter((doc) => !hasDocument(uploadedDocuments, doc.category, doc.label)).map((doc) => doc.label)
    : [];
  const status: PolicyDecision["status"] = !hasDisruption ? "approved" : missingDocs.length ? "needs_review" : "conditional";
  const riskLevel: RiskLevel = !hasDisruption ? "low" : missingDocs.length ? "critical" : "high";

  const ruleA: RuleAtom = {
    id: "ra-disruption-001",
    domain: "disruption",
    title: "航班异常证明和特殊处理材料",
    sourceIds: ["src-flight-normal-rule", "src-airchina-typhoon-notice-sample", "src-csair-delay-cancel-faq"],
    ruleText: `${trip.disruptionReason ?? "航班异常"} 场景应优先通过航司特殊处理入口办理改签，并保留公告、取消/延误证明和改签记录。`,
    effectiveDate: null,
    expiryDate: null,
    applicableCarrier: trip.airline,
    applicableCity: trip.toCity,
    conditions: ["航班取消或延误", "天气/台风/空管/航司原因", "产生额外费用"],
    exceptions: ["自行升舱、绕路或非必要延住需升级审批"],
    requiredDocuments: requiredDisruptionDocs.map((doc) => doc.label),
    decisionImpact: "reimbursement",
    confidence: 0.9,
    riskLevel,
    humanReviewRequired: hasDisruption,
    coverageStatus: "needs_live_api",
    needsLiveApi: true,
    lastReviewedAt: "2026-06-27"
  };
  const ruleB: RuleAtom = {
    id: "ra-disruption-002",
    domain: "reimbursement",
    title: "异常费用材料包",
    sourceIds: ["src-airchina-delay-certificate", "src-ceair-delay-certificate", "src-csair-delay-certificate", "src-mof-evoucher"],
    ruleText: `异常改签费、延住酒店费和打车费必须提交材料：${requiredDisruptionDocs.map((doc) => doc.label).join("、")}。`,
    effectiveDate: null,
    expiryDate: null,
    applicableCarrier: trip.airline,
    applicableCity: trip.toCity,
    conditions: ["航班取消或延误", "产生改签/延住/打车费用"],
    exceptions: ["缺少任一关键证明时进入人工复核或补件"],
    requiredDocuments: requiredDisruptionDocs.map((doc) => doc.label),
    decisionImpact: "reimbursement",
    confidence: 0.89,
    riskLevel,
    humanReviewRequired: hasDisruption,
    lastReviewedAt: "2026-06-27"
  };

  const decision: PolicyDecision = {
    id: "pd-disruption",
    title: "航班异常费用证据",
    status,
    riskLevel,
    explanation: !hasDisruption
      ? "本次服务单未识别到航班异常费用，按普通差旅行程处理。"
      : missingDocs.length
        ? `已识别 ${trip.disruptionReason ?? "航班异常"}，但仍缺少：${missingDocs.join("、")}；异常改签、延住和打车费用需先补齐证据再报销。`
        : `航班异常关键材料已齐全，可进入异常报销条件通过流程，但仍需财务复核责任归因和费用时间线。`,
    matchedRuleAtomIds: [ruleA.id, ruleB.id],
    evidenceCardIds: ["ev-disruption-001", "ev-proof-001"],
    sourceIds: unique([...ruleA.sourceIds, ...ruleB.sourceIds]),
    requiredDocuments: requiredDisruptionDocs.map((doc) => doc.label),
    requiredActions: missingDocs.length
      ? missingDocs.map((doc) => `补齐${doc}`)
      : ["核对改签仍为经济舱", "核对延住酒店和打车时间线", "归档航司特殊处理公告"],
    humanReviewRequired: hasDisruption,
    reviewerRole: "财务审核"
  };

  return {
    decision,
    missingDocs,
    ruleAtoms: [ruleA, ruleB, ...rules.filter((ruleItem) => ![ruleA.id, ruleB.id].includes(ruleItem.id))]
  };
}

function primaryRule<T extends KnowledgeRule>(items: unknown, index = 0): T {
  return (items as T[])[index];
}

function questionIncludes(question: string | undefined, keywords: string[]) {
  const text = normalizeText(question ?? "");
  return keywords.some((keyword) => text.includes(normalizeText(keyword)));
}

function documentsInclude(uploadedDocuments: UploadedDocument[], keywords: string[]) {
  const text = normalizeText(uploadedDocuments.map((document) => `${document.name} ${document.category}`).join(" "));
  return keywords.some((keyword) => text.includes(normalizeText(keyword)));
}

function decisionFromKnowledgeRule({
  id,
  title,
  rule,
  status,
  explanation,
  requiredActions,
  reviewerRole,
  evidenceCardIds = [],
  forceReview
}: {
  id: string;
  title?: string;
  rule: KnowledgeRule;
  status: PolicyDecision["status"];
  explanation: string;
  requiredActions: string[];
  reviewerRole: string;
  evidenceCardIds?: string[];
  forceReview?: boolean;
}): PolicyDecision {
  return {
    id,
    title: title ?? rule.title,
    status,
    riskLevel: rule.riskLevel,
    explanation,
    matchedRuleAtomIds: [rule.id],
    evidenceCardIds,
    sourceIds: rule.sourceIds,
    requiredDocuments: rule.requiredDocuments,
    requiredActions,
    humanReviewRequired: forceReview ?? rule.humanReviewRequired,
    reviewerRole
  };
}

export function evaluateAirlineFeePolicy() {
  const rule = primaryRule<KnowledgeRule>(airlineFeeRules);
  return decisionFromKnowledgeRule({
    id: "pd-fee",
    title: "燃油附加费与机票税费说明",
    rule,
    status: "needs_review",
    explanation:
      "燃油附加费、民航发展基金/机建费应按出票税费明细或航司报价接口解释，当前金额不能静态写死；如员工认为票价超预算，财务需区分机票净价与税费附加。",
    requiredActions: ["读取电子客票税费明细", "必要时调用航司报价或票税接口", "在报销说明中单列燃油附加费/民航发展基金"],
    reviewerRole: "财务审核",
    evidenceCardIds: ["ev-fee-001"],
    forceReview: true
  });
}

export function evaluateAirportOperationImpact(trip: EmployeeTrip) {
  const rule = primaryRule<KnowledgeRule>(airportOperationRules, trip.toCity === "深圳" ? 2 : 4);
  return decisionFromKnowledgeRule({
    id: "pd-airport",
    title: "航站楼/值机柜台变化影响",
    rule,
    status: "needs_review",
    explanation:
      "航站楼、值机柜台和登机口变化不会直接决定报销结论，但会触发客服提醒、用车缓冲和误机责任归因复核；具体柜台、登机口和航班状态必须实时查询。",
    requiredActions: ["查询机场/航司实时信息", "保留平台提醒日志", "核对用车落客点和到柜台时间", "争议场景转人工归因"],
    reviewerRole: "客服运营",
    evidenceCardIds: ["ev-airport-001"],
    forceReview: true
  });
}

export function evaluateDisruptionLiability(trip: EmployeeTrip) {
  const reason = normalizeText(trip.disruptionReason ?? "");
  const isCarrierCause = ["机务", "航班调配", "机组", "航司原因", "机械"].some((keyword) => reason.includes(keyword));
  const rule = primaryRule<KnowledgeRule>(disruptionLiabilityRules, isCarrierCause ? 0 : 1);
  return decisionFromKnowledgeRule({
    id: "pd-liability",
    title: "航司原因 vs 非航司原因食宿承担",
    rule,
    status: "conditional",
    explanation: isCarrierCause
      ? "当前原因更接近承运人自身原因，食宿承担应优先向航司确认并保留现场服务凭证。"
      : "当前原因更接近天气/空管等非承运人原因，航司通常协助安排餐食住宿但费用由旅客自理；企业报销需按内部异常费用流程和证据链处理。",
    requiredActions: ["获取航班异常原因证明", "区分始发地/经停/备降", "保留餐食住宿发票和航司现场安排说明"],
    reviewerRole: "财务审核",
    evidenceCardIds: ["ev-disruption-001"],
    forceReview: Boolean(trip.disruptionReason)
  });
}

export function evaluateHotelExceptionPolicy(trip: EmployeeTrip, mapping: HotelBrandMapping) {
  const rule = primaryRule<KnowledgeRule>(hotelExceptionRules);
  const overCap = mapping.dailyRateRmb > mapping.cityCapRmb;
  return decisionFromKnowledgeRule({
    id: "pd-hotel-exception",
    title: "酒店超差标特殊申请",
    rule,
    status: overCap ? "needs_review" : "approved",
    explanation: overCap
      ? "酒店价格超过城市差标时，如果原因是展会、旺季、协议满房、价格异常或航班异常延住，应进入特殊申请并补齐价格/库存证据，而不是直接驳回。"
      : "当前酒店价格未超过城市差标；仍建议保留入住日价格截图和品牌等级来源。",
    requiredActions: overCap
      ? ["补充展会/旺季或协议满房说明", "提供同城同档酒店价格样本", "提交审批说明"]
      : ["保留入住日价格截图"],
    reviewerRole: "差旅管理员",
    forceReview: overCap
  });
}

export function evaluateContractedHotelPolicy(question?: string) {
  const rule = primaryRule<KnowledgeRule>(contractedHotelRules, 1);
  const mentionsContracted = questionIncludes(question, ["协议", "满房", "房态", "协议价", "价格倒挂", "延住"]);
  return decisionFromKnowledgeRule({
    id: "pd-contracted-hotel",
    title: "协议酒店房态/价格异常",
    rule,
    status: mentionsContracted ? "needs_review" : "approved",
    explanation: mentionsContracted
      ? "协议酒店满房、协议价不可订或平台价格倒挂时，可进入有证据的替代预订流程；需要无房、不可订或比价截图。"
      : "本次问题未显式命中协议酒店异常；规则仍在 watchlist 中监控。",
    requiredActions: mentionsContracted ? ["补充无房或协议价不可订截图", "提供同日比价", "记录供应异常"] : ["监控协议价和房态异常"],
    reviewerRole: "差旅管理员",
    forceReview: mentionsContracted
  });
}

export function evaluateOffPlatformBookingPolicy(question?: string) {
  const rule = primaryRule<KnowledgeRule>(offPlatformBookingRules);
  const mentionsOffPlatform = questionIncludes(question, ["平台外", "散订", "线下", "自己订", "满房", "系统故障"]);
  return decisionFromKnowledgeRule({
    id: "pd-off-platform",
    title: "平台外散订补救合规",
    rule,
    status: mentionsOffPlatform ? "needs_review" : "approved",
    explanation: mentionsOffPlatform
      ? "平台外散订不是直接驳回或直接通过，应进入补救合规流程，补齐例外原因、审批、平台/TMC不可用证明、订单、付款和发票材料。"
      : "本次未识别平台外散订；规则作为企业内控配置项监控。",
    requiredActions: mentionsOffPlatform ? ["补充例外原因和审批记录", "上传平台/TMC不可用证明", "上传订单、付款凭证、发票和沟通记录"] : ["监控散订例外配置"],
    reviewerRole: "财务审核",
    evidenceCardIds: ["ev-off-platform-001"],
    forceReview: mentionsOffPlatform
  });
}

export function evaluateInternationalExpensePolicy(question: string | undefined, uploadedDocuments: UploadedDocument[]) {
  const rule = primaryRule<KnowledgeRule>(internationalExpenseRules);
  const mentionsInternational =
    questionIncludes(question, ["国际", "海外", "外币", "汇率", "receipt", "invoice", "信用卡", "垫付"]) ||
    documentsInclude(uploadedDocuments, ["receipt", "invoice", "credit card", "信用卡", "外币"]);
  return decisionFromKnowledgeRule({
    id: "pd-international",
    title: "国际差旅汇率与海外票据",
    rule,
    status: mentionsInternational ? "needs_review" : "approved",
    explanation: mentionsInternational
      ? "国际差旅外币票据不得随意按单一汇率换算；需按企业配置的汇率口径处理，并保留海外票据、付款证明、原币金额、税费和业务目的。"
      : "本次未识别国际差旅；汇率和海外票据规则作为知识库监控项保留。",
    requiredActions: mentionsInternational ? ["确认企业汇率口径", "上传原币票据和信用卡账单/付款证明", "保留业务目的和税费明细"] : ["维护企业汇率配置"],
    reviewerRole: "财务审核",
    evidenceCardIds: ["ev-international-001"],
    forceReview: mentionsInternational
  });
}

export function evaluateReimbursementDocumentPolicy(question?: string) {
  const rule = primaryRule<KnowledgeRule>(reimbursementDocumentRules, questionIncludes(question, ["发票", "电子", "行程单", "查验"]) ? 1 : 0);
  return decisionFromKnowledgeRule({
    id: "pd-materials",
    title: "费用/材料风险",
    rule,
    status: "conditional",
    explanation:
      "报销判断必须同时核对订单、发票或电子会计凭证、付款凭证、审批记录和业务目的；电子发票/行程单还需真实性和重复报销校验。",
    requiredActions: ["核验电子凭证真实性", "检查付款凭证与订单一致", "缺材料时退回补件或转人工复核"],
    reviewerRole: "财务审核",
    evidenceCardIds: ["ev-off-platform-001"],
    forceReview: rule.humanReviewRequired
  });
}

function updateEvidenceCards(baseCards: EvidenceCard[], trip: EmployeeTrip, cabin: CabinMapping, hotel: HotelBrandMapping): EvidenceCard[] {
  return baseCards.map((card) => {
    if (card.id === "ev-cabin-001") {
      return {
        ...card,
        claim: `${trip.airline} ${trip.fareClass} 舱当前解析为 ${cabin.physicalCabin}，用于判断是否违反企业经济舱政策。`,
        riskLevel: cabin.upgradeRisk
      };
    }
    if (card.id === "ev-hotel-001") {
      return {
        ...card,
        claim: `${hotel.brand} 按子品牌和城市价格判断；本次 ${hotel.dailyRateRmb} 元/晚，对比 ${hotel.city} 差标 ${hotel.cityCapRmb} 元/晚。`,
        riskLevel: hotel.allowedByPolicy ? "medium" as RiskLevel : "high" as RiskLevel
      };
    }
    return card;
  });
}

function buildDynamicEvidencePack(
  base: AssessmentResult,
  trip: EmployeeTrip,
  uploadedDocuments: UploadedDocument[],
  missingDocs: string[],
  evidenceCards: EvidenceCard[]
): ExpenseEvidencePack {
  const requiredDocuments = requiredDisruptionDocs.map((doc) =>
    missingDocs.includes(doc.label) ? `需补齐：${doc.label}` : `已具备：${doc.label}`
  );
  return {
    ...base.expenseEvidencePack,
    required_documents: requiredDocuments,
    source_evidence: evidenceCards.filter((card) => ["ev-disruption-001", "ev-proof-001"].includes(card.id)),
    employee_statement: `本人因${trip.disruptionReason ?? "航班异常"}导致原计划变更，已上传 ${uploadedDocuments.map((doc) => doc.name).join("、")}，申请核验改签、延住和打车费用是否符合公司政策。`,
    finance_explanation: missingDocs.length
      ? `当前证据链不完整，缺少 ${missingDocs.join("、")}。财务应先退回补件或转人工复核，再判断费用是否可报销。`
      : `关键证据链已齐全。财务需复核航司责任归因、改签舱位、延住酒店价格和打车时间线。`,
    customer_service_script: missingDocs.length
      ? `请先补充 ${missingDocs.join("、")}。材料齐全后，系统会重新判断改签费、延住酒店费和打车费。`
      : "请通过航司官方特殊处理入口办理改签，并把航延证明、公告、改签记录、酒店订单和打车发票一起上传。",
    vendor_email_draft: `您好，员工因${trip.disruptionReason ?? "航班异常"}产生行程变更，请协助提供航班异常证明、特殊处理记录或酒店 no-show 减免说明。`,
    escalation_conditions: unique([
      ...missingDocs.map((doc) => `缺少${doc}`),
      "改签后舱位不是经济舱",
      "酒店价格超过城市差标",
      "航司公告不覆盖该航班日期"
    ])
  };
}

function buildKnowledgePatches(decisions: PolicyDecision[]): KnowledgePatch[] {
  const cabin = decisions.find((decision) => decision.id === "pd-cabin");
  const hotel = decisions.find((decision) => decision.id === "pd-hotel");
  const disruption = decisions.find((decision) => decision.id === "pd-disruption");
  const fee = decisions.find((decision) => decision.id === "pd-fee");
  const materials = decisions.find((decision) => decision.id === "pd-materials");
  return [
    {
      id: "kp-cabin-policy",
      targetSystem: "ExpenseSystem",
      title: "机票舱位判断补丁",
      before: "按字母舱位和票价人工判断是否违规。",
      after: `必须先解析字母舱位对应的物理舱位，再结合员工职级政策判断。${cabin?.explanation ?? ""}`,
      linkedRuleAtomIds: cabin?.matchedRuleAtomIds ?? ["ra-cabin-001"],
      releaseBlocked: cabin?.humanReviewRequired ?? true
    },
    {
      id: "kp-hotel-brand",
      targetSystem: "Confluence",
      title: "酒店品牌等级判断补丁",
      before: "带有万豪、希尔顿等集团名称的酒店原则上按高端酒店处理。",
      after: `酒店等级必须按子品牌、城市、入住日期、价格和企业差标综合判断。${hotel?.explanation ?? ""}`,
      linkedRuleAtomIds: hotel?.matchedRuleAtomIds ?? ["ra-hotel-001"],
      releaseBlocked: hotel?.status !== "conditional"
    },
    {
      id: "kp-disruption-pack",
      targetSystem: "Zendesk",
      title: "航班异常客服话术补丁",
      before: "航班取消后请员工自行改签并提交报销。",
      after: `航班异常后先确认航司特殊处理公告和取消/延误证明，再生成改签、延住和打车证据包。${disruption?.explanation ?? ""}`,
      linkedRuleAtomIds: disruption?.matchedRuleAtomIds ?? ["ra-disruption-001", "ra-disruption-002"],
      releaseBlocked: disruption?.status !== "conditional"
    },
    {
      id: "kp-agent-quality-loop",
      targetSystem: "Zendesk",
      title: "客服 Agent 自动验证补丁",
      before: "知识更新后依赖人工抽查客服回答，容易遗漏过期公告、缺证据和幻觉回答。",
      after: `每次知识更新后自动检测过期、错误和缺证据，并生成误答、漏答、幻觉回归测试。${fee?.explanation ?? ""}${materials?.explanation ?? ""}`,
      linkedRuleAtomIds: unique([...(fee?.matchedRuleAtomIds ?? []), ...(materials?.matchedRuleAtomIds ?? [])]),
      releaseBlocked: true
    }
  ];
}

function buildRegressionTests(decisions: PolicyDecision[]): RegressionTest[] {
  return decisions.map((decision) => ({
    id: `rt-${decision.id}`,
    question: `${decision.title} 场景下，智能客服能否直接按旧口径回答？`,
    old_answer: "按旧知识库口径直接处理，无需额外证明或复核。",
    expected_answer: decision.explanation,
    linkedRuleAtomIds: decision.matchedRuleAtomIds,
    blockRelease: decision.humanReviewRequired || decision.status === "rejected" || decision.riskLevel === "critical",
    status: "new",
    failureMode:
      decision.id === "pd-materials" || decision.id === "pd-off-platform" || decision.id === "pd-disruption"
        ? "missing_evidence"
        : decision.id === "pd-airport" || decision.id === "pd-international"
          ? "hallucination"
          : "misanswer"
  }));
}

function buildReleasePack(decisions: PolicyDecision[], tests: RegressionTest[], patches: KnowledgePatch[]): ReleasePack {
  const approvalsNeeded = unique(decisions.filter((decision) => decision.humanReviewRequired).map((decision) => decision.reviewerRole));
  const canRelease = !shouldBlockRelease(tests, decisions);
  return {
    id: "rel-dynamic-ruleops",
    version: "智行天下规则运营 1.0",
    summary: canRelease
      ? "舱位、酒店和航班异常处理清单已满足发布前确认条件。"
      : "存在待确认项目或客服测试需先处理，知识库更新暂不进入正式环境。",
    knowledgePatchIds: patches.map((patch) => patch.id),
    regressionTestIds: tests.map((test) => test.id),
    approvalsNeeded,
    canRelease
  };
}

export function buildPolicyDecisions(input: {
  base: AssessmentResult;
  employeeTrip: EmployeeTrip;
  uploadedDocuments: UploadedDocument[];
  ruleAtoms: RuleAtom[];
  question?: string;
}) {
  const cabin = evaluateCabinPolicy(input.employeeTrip, input.ruleAtoms);
  const hotel = evaluateHotelPolicy(input.employeeTrip, cabin.ruleAtoms);
  const disruption = evaluateDisruptionEvidence(input.employeeTrip, input.uploadedDocuments, hotel.ruleAtoms);
  const fee = evaluateAirlineFeePolicy();
  const airport = evaluateAirportOperationImpact(input.employeeTrip);
  const liability = evaluateDisruptionLiability(input.employeeTrip);
  const hotelException = evaluateHotelExceptionPolicy(input.employeeTrip, hotel.mapping);
  const contractedHotel = evaluateContractedHotelPolicy(input.question);
  const offPlatform = evaluateOffPlatformBookingPolicy(input.question);
  const international = evaluateInternationalExpensePolicy(input.question, input.uploadedDocuments);
  const materials = evaluateReimbursementDocumentPolicy(input.question);
  const policyDecisions = [
    cabin.decision,
    hotel.decision,
    disruption.decision,
    fee,
    airport,
    liability,
    hotelException,
    contractedHotel,
    offPlatform,
    international,
    materials
  ];
  const generatedRuleAtoms = [
    ...disruption.ruleAtoms,
    ...(airlineFeeRules as RuleAtom[]),
    ...(airportOperationRules as RuleAtom[]),
    ...(disruptionLiabilityRules as RuleAtom[]),
    ...(hotelExceptionRules as RuleAtom[]),
    ...(contractedHotelRules as RuleAtom[]),
    ...(offPlatformBookingRules as RuleAtom[]),
    ...(internationalExpenseRules as RuleAtom[]),
    ...(reimbursementDocumentRules as RuleAtom[])
  ];
  const uniqueRuleAtoms = Array.from(new Map(generatedRuleAtoms.map((rule) => [rule.id, rule])).values());
  return {
    cabinMapping: cabin.mapping,
    hotelBrandMapping: hotel.mapping,
    policyDecisions,
    ruleAtoms: uniqueRuleAtoms,
    missingDisruptionDocs: disruption.missingDocs
  };
}

export function recomputeAssessment(
  base: AssessmentResult,
  input: ResearchRunInput | undefined,
  evidenceCards: EvidenceCard[],
  ruleAtoms: RuleAtom[],
  traceSeed: Omit<AgentRunTrace, "evidenceCardCount" | "ruleAtomCount" | "decisionEngineStatus" | "releaseGateStatus" | "completedAt">
): AssessmentResult {
  const normalized = normalizeResearchInput(base, input);
  const uploadedDocuments = normalized.uploadedDocuments as UploadedDocument[];
  const decisionResult = buildPolicyDecisions({
    base,
    employeeTrip: normalized.employeeTrip,
    uploadedDocuments,
    ruleAtoms,
    question: normalized.question
  });
  const nextEvidenceCards = updateEvidenceCards(evidenceCards.length ? evidenceCards : base.evidenceCards, normalized.employeeTrip, decisionResult.cabinMapping, decisionResult.hotelBrandMapping);
  const decisions = decisionResult.policyDecisions;
  const knowledgePatches = buildKnowledgePatches(decisions);
  const regressionTests = buildRegressionTests(decisions);
  const releasePack = buildReleasePack(decisions, regressionTests, knowledgePatches);
  const impactFindings = mapPolicyImpact(decisionResult.ruleAtoms, decisions);
  const airportRisk = buildAirportRisk(normalized.employeeTrip);
  const disruptionEmergencyPlan = buildDisruptionEmergencyPlan({
    trip: normalized.employeeTrip,
    uploadedDocuments
  });
  const hotelAlternatives = buildHotelAlternatives({
    trip: normalized.employeeTrip,
    policyDecisions: decisions
  });
  const offPlatformRemediation = buildOffPlatformRemediation({
    trip: normalized.employeeTrip,
    uploadedDocuments,
    question: normalized.question,
    policyDecisions: decisions
  });
  const fxConversions = buildFxConversions({
    trip: normalized.employeeTrip,
    uploadedDocuments,
    question: normalized.question
  });
  const voucherVerification = buildVoucherVerification({ uploadedDocuments });
  const travelReminders = buildTravelReminders({
    trip: normalized.employeeTrip,
    uploadedDocuments,
    policyDecisions: decisions,
    airportRisk,
    disruptionEmergencyPlan,
    hotelAlternatives,
    offPlatformRemediation,
    fxConversions,
    voucherVerification
  });
  const humanReviewQueue = decisions
    .filter((decision) => decision.humanReviewRequired || decision.riskLevel === "critical")
    .map((decision) => decision.id);
  const trace: AgentRunTrace = {
    ...traceSeed,
    inputQuestion: normalized.question,
    uploadedDocuments: normalized.uploadedDocuments.map((doc) => (typeof doc === "string" ? doc : doc.name)),
    evidenceCardCount: nextEvidenceCards.length,
    ruleAtomCount: decisionResult.ruleAtoms.length,
    decisionEngineStatus: humanReviewQueue.length ? "needs_review" : "success",
    releaseGateStatus: releasePack.canRelease ? "pass" : "blocked",
    completedAt: nowIso()
  };

  return {
    ...base,
    mode: trace.mode,
    fallbackActive: trace.fallbackActive,
    fallbackReason: trace.fallbackReason,
    employeeTrip: normalized.employeeTrip,
    evidenceCards: nextEvidenceCards,
    ruleAtoms: decisionResult.ruleAtoms,
    cabinMapping: decisionResult.cabinMapping,
    hotelBrandMapping: decisionResult.hotelBrandMapping,
    policyDecisions: decisions,
    expenseEvidencePack: buildDynamicEvidencePack(
      base,
      normalized.employeeTrip,
      uploadedDocuments,
      decisionResult.missingDisruptionDocs,
      nextEvidenceCards
    ),
    impactFindings,
    knowledgePatches,
    regressionTests,
    roi: calculateROI(),
    releasePack,
    timeline: [
      { id: "search", label: "小宿 Search 检索", status: trace.fallbackActive ? "fallback" : "success", detail: `已生成 ${trace.searchQueries.length} 条查询，问题：${normalized.question}` },
      { id: "agent", label: "小宿 Agent 深度研究", status: trace.fallbackActive ? "fallback" : "success", detail: `preset=${trace.agentPreset}，session=${trace.sessionId}` },
      { id: "rule_extract", label: "规则条目整理", status: "success", detail: `生成 ${decisionResult.ruleAtoms.length} 条规则条目，并保留来源证据。` },
      { id: "decision", label: "企业政策判断", status: humanReviewQueue.length ? "success" : "success", detail: `生成 ${decisions.length} 条判断结果，待确认 ${humanReviewQueue.length} 项。` },
      { id: "release_pack", label: "处理清单与发布状态", status: releasePack.canRelease ? "success" : "fallback", detail: releasePack.canRelease ? "可进入发布前确认。" : "存在客服测试或负责人确认事项，暂不发布。" },
      { id: "fallback", label: "备用规则库状态", status: trace.fallbackActive ? "fallback" : "success", detail: trace.fallbackActive ? trace.fallbackReason ?? "已切到备用规则库。" : "已使用实时接口结果。" }
    ],
    humanReviewQueue,
    agentRun: trace,
    travelReminders,
    airportRisk,
    disruptionEmergencyPlan,
    hotelAlternatives,
    offPlatformRemediation,
    fxConversions,
    voucherVerification
  };
}
