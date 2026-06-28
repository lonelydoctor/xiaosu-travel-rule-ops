import disruptionCases from "@/data/mock/disruption_cases.json";
import type { DisruptionCase, DisruptionEmergencyPlan, EmployeeTrip, UploadedDocument } from "@/lib/types";

type RequiredDisruptionDocument = {
  name: string;
  categories: UploadedDocument["category"][];
  keywords: string[];
  whyNeeded: string;
};

const requiredDocuments: RequiredDisruptionDocument[] = [
  {
    name: "航班取消/延误证明",
    categories: ["flight_delay_proof"],
    keywords: ["航班取消证明", "航延证明", "延误证明", "delay certificate"],
    whyNeeded: "用于证明航班异常事实、原因、航班号和日期。"
  },
  {
    name: "航司特殊处理公告",
    categories: ["airline_special_handling"],
    keywords: ["特殊处理公告", "退改公告", "免费退改", "special handling"],
    whyNeeded: "用于确认该客票是否落入航司免费退改或特殊处理范围。"
  },
  {
    name: "原机票和改签记录",
    categories: ["ticket", "rebooking_record"],
    keywords: ["电子客票", "行程单", "改签记录", "变更记录", "rebooking"],
    whyNeeded: "用于串联原航班、改签航班、舱位和价差。"
  },
  {
    name: "延住酒店订单与发票",
    categories: ["hotel_order", "invoice"],
    keywords: ["延住", "酒店订单", "住宿发票", "hotel invoice"],
    whyNeeded: "用于证明延住时间和住宿费用与航班异常相关。"
  },
  {
    name: "打车行程单与发票",
    categories: ["taxi_invoice"],
    keywords: ["打车发票", "网约车", "出租", "taxi"],
    whyNeeded: "用于证明异常交通费用的时间、路线和金额。"
  }
];

function normalizeText(value = "") {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

function hasAny(text: string, keywords: string[]) {
  const normalized = normalizeText(text);
  return keywords.some((keyword) => normalized.includes(normalizeText(keyword)));
}

function documentText(document: UploadedDocument) {
  return `${document.name} ${document.category}`;
}

function hasDocument(uploadedDocuments: UploadedDocument[], required: RequiredDisruptionDocument) {
  return uploadedDocuments.some((document) => {
    const text = documentText(document);
    return required.categories.includes(document.category) || hasAny(text, required.keywords);
  });
}

function hasDisruptionSignal(trip: EmployeeTrip, uploadedDocuments: UploadedDocument[]) {
  const text = uploadedDocuments.map(documentText).join(" ");
  return Boolean(
    trip.disruptionReason ||
      hasAny(text, ["航班取消", "航班延误", "航变", "延误证明", "取消通知", "改签", "特殊处理", "delay", "cancel"])
  );
}

export function buildDisruptionEmergencyPlan({
  trip,
  uploadedDocuments
}: {
  trip: EmployeeTrip;
  uploadedDocuments: UploadedDocument[];
}): DisruptionEmergencyPlan {
  const caseData = (disruptionCases as DisruptionCase[])[0];
  const triggered = hasDisruptionSignal(trip, uploadedDocuments);
  const documents = requiredDocuments.map((document) => ({
    name: document.name,
    status: hasDocument(uploadedDocuments, document) ? "ready" as const : "missing" as const,
    whyNeeded: document.whyNeeded
  }));
  const missingDocuments = documents.filter((document) => document.status === "missing");

  if (!triggered) {
    return {
      id: "disruption-plan-not-triggered",
      status: "not_triggered",
      reason: "当前服务单未识别航班取消、延误或异常改签信号。",
      immediateActions: [],
      requiredDocuments: documents,
      escalationTriggers: [],
      customerServiceScript: "当前按普通差旅材料检查；如后续发生航变，请补充航司通知和异常证明。"
    };
  }

  const status: DisruptionEmergencyPlan["status"] = missingDocuments.length ? "materials_missing" : "ready_for_review";

  return {
    id: `disruption-plan-${trip.id}`,
    status,
    reason: missingDocuments.length
      ? `已识别${trip.disruptionReason ?? "航班异常"}，仍缺少${missingDocuments.map((document) => document.name).join("、")}。`
      : `${caseData.reason} 的关键材料已齐全，可进入异常费用复核。`,
    immediateActions: [
      {
        id: "action-special-handling",
        title: "先走航司特殊处理入口",
        detail: caseData.decision,
        ownerRole: "员工/差旅客服",
        completed: hasDocument(uploadedDocuments, requiredDocuments[1])
      },
      {
        id: "action-delay-proof",
        title: "获取航班取消或延误证明",
        detail: "证明需包含航班号、日期、取消或延误原因、出具机构和时间。",
        ownerRole: "员工",
        completed: hasDocument(uploadedDocuments, requiredDocuments[0])
      },
      {
        id: "action-expense-timeline",
        title: "汇总改签、延住和交通费用时间线",
        detail: `${caseData.rebookingRecord}；${caseData.extendedStay}；打车费用样例 ${caseData.taxiCostRmb} 元。`,
        ownerRole: "财务审核",
        completed:
          hasDocument(uploadedDocuments, requiredDocuments[2]) &&
          hasDocument(uploadedDocuments, requiredDocuments[3]) &&
          hasDocument(uploadedDocuments, requiredDocuments[4])
      }
    ],
    requiredDocuments: documents,
    escalationTriggers: [
      "缺少航班取消/延误证明或航司特殊处理公告",
      "改签后进入更高物理舱位",
      "延住酒店超过城市差标且缺少协议满房或价格异常证明",
      "异常交通费用与航班取消时间线不一致"
    ],
    customerServiceScript: missingDocuments.length
      ? `请补充${missingDocuments.map((document) => document.name).join("、")}。材料齐全后，系统会重新生成异常费用复核结论。`
      : "材料已齐全，请财务按航司责任归因、改签舱位、延住酒店和用车时间线复核。"
  };
}
