import invoiceSamples from "@/data/mock/invoice_samples.json";
import oaContext from "@/data/mock/oa_context.json";
import internalPolicy from "@/data/mock/internal_policy.json";
import { runOpenAiNextJson } from "@/lib/llm/openaiNextClient";
import { buildFxConversions } from "@/lib/orchestrator/internationalExpense";
import { buildOffPlatformRemediation } from "@/lib/orchestrator/travelReadiness";
import { buildVoucherVerification } from "@/lib/orchestrator/voucherVerification";
import type {
  EmployeeTrip,
  InvoiceComplianceFinding,
  InvoiceComplianceResult,
  InvoiceDocument,
  OAIntegrationContext,
  PolicyDecision,
  TravelPolicy,
  UploadedDocument
} from "@/lib/types";

const policy = internalPolicy as TravelPolicy;
const oa = oaContext as OAIntegrationContext;
const findingStatuses: InvoiceComplianceFinding["status"][] = ["pass", "needs_review", "failed"];
const overallStatuses: InvoiceComplianceResult["overallStatus"][] = ["pass", "needs_review", "failed"];
const documentTypes: InvoiceDocument["documentType"][] = [
  "flight_itinerary",
  "hotel_invoice",
  "taxi_invoice",
  "delay_certificate",
  "special_handling_notice",
  "other"
];

function normalize(value = "") {
  return value.toLowerCase().replace(/\s/g, "");
}

function statusFromDecision(decision?: PolicyDecision): InvoiceComplianceFinding["status"] {
  if (!decision) return "needs_review";
  if (decision.status === "rejected") return "failed";
  if (decision.status === "needs_review") return "needs_review";
  return "pass";
}

function toDocumentName(input: string | UploadedDocument) {
  return typeof input === "string" ? input : input.name;
}

function includesAny(text: string, keywords: string[]) {
  const normalized = normalize(text);
  return keywords.some((keyword) => normalized.includes(normalize(keyword)));
}

export function getMatchedInvoiceDocuments(uploadedDocuments: Array<string | UploadedDocument>): InvoiceDocument[] {
  const uploadedNames = uploadedDocuments.map(toDocumentName);
  return (invoiceSamples as unknown as InvoiceDocument[])
    .filter((sample) =>
      uploadedNames.some((name) => {
        const uploaded = normalize(name);
        const file = normalize(sample.fileName);
        return uploaded.includes(file) || file.includes(uploaded) || includesAny(name, [sample.documentType, sample.invoiceNo ?? ""]);
      })
    )
    .map((document) => ({ ...document, parsedFields: { ...document.parsedFields } }));
}

export function checkInvoiceCompliance({
  trip,
  uploadedDocuments,
  policyDecisions = [],
  claimId = oa.expenseClaim.id
}: {
  trip: EmployeeTrip;
  uploadedDocuments: Array<string | UploadedDocument>;
  policyDecisions?: PolicyDecision[];
  claimId?: string;
}): InvoiceComplianceResult {
  const parsedDocuments = getMatchedInvoiceDocuments(uploadedDocuments);
  const uploadedText = uploadedDocuments.map(toDocumentName).join(" ");
  const decisionById = Object.fromEntries(policyDecisions.map((decision) => [decision.id, decision]));
  const cityCap = policy.cityHotelCaps[trip.toCity] ?? 600;
  const hotelOverCap = Number(trip.hotelPriceRmb) > cityCap;
  const hasTicket = includesAny(uploadedText, ["客票", "行程单", "机票"]);
  const hasHotelInvoice = includesAny(uploadedText, ["住宿发票", "酒店发票", "万豪万枫住宿发票"]);
  const hasDisruptionNotice = includesAny(uploadedText, ["航班取消通知", "航变通知", "取消通知截图"]);
  const hasTaxiInvoice = includesAny(uploadedText, ["打车发票", "出租", "网约车"]);
  const hasDelayProof = includesAny(uploadedText, ["航班取消证明", "航延证明", "延误证明"]);
  const hasSpecialNotice = includesAny(uploadedText, ["特殊处理公告", "退改公告"]);
  const hasRebooking = includesAny(uploadedText, ["改签记录", "变更记录"]);
  const hasDisruptionExpense = hasTaxiInvoice || hasDisruptionNotice;
  const missingDocuments = [
    !hasTicket ? "电子客票行程单" : "",
    !hasHotelInvoice ? "住宿发票" : "",
    hasDisruptionExpense && !hasDelayProof ? "航班取消/延误证明" : "",
    hasDisruptionExpense && !hasSpecialNotice ? "航司特殊处理公告" : "",
    hasDisruptionExpense && !hasRebooking ? "改签记录" : ""
  ].filter(Boolean);

  const findings: InvoiceComplianceFinding[] = [
    {
      id: "invoice-flight-policy",
      title: "机票舱位与客票材料",
      status: hasTicket ? statusFromDecision(decisionById["pd-cabin"]) : "needs_review",
      reason: hasTicket
        ? `已解析 ${trip.airline} ${trip.flightNo} / ${trip.fareClass} 舱，并关联当前机票规则判断。`
        : "未找到电子客票行程单，无法核对航司、航班号、舱位和票价。",
      linkedDecisionIds: ["pd-cabin"],
      requiredAction: hasTicket ? "把客票解析结果写回费用单附件说明" : "请上传电子客票行程单",
      reviewerRole: "财务审核"
    },
    {
      id: "invoice-hotel-cap",
      title: "酒店发票与城市差标",
      status: !hasHotelInvoice ? "needs_review" : hotelOverCap ? "needs_review" : statusFromDecision(decisionById["pd-hotel"]),
      reason: !hasHotelInvoice
        ? "未找到住宿发票，无法核对开票方、入住日期和金额。"
        : hotelOverCap
          ? `住宿发票金额 ${trip.hotelPriceRmb} 元/晚超过 ${trip.toCity} 差标 ${cityCap} 元/晚，需要说明原因。`
          : `住宿发票金额 ${trip.hotelPriceRmb} 元/晚未超过 ${trip.toCity} 差标 ${cityCap} 元/晚。`,
      linkedDecisionIds: ["pd-hotel", "pd-hotel-exception"],
      requiredAction: !hasHotelInvoice ? "请上传住宿发票" : hotelOverCap ? "补充展会、协议满房或航班异常延住说明" : "保留酒店品牌和价格截图",
      reviewerRole: "差旅管理员"
    },
    {
      id: "invoice-disruption-proof",
      title: "航班异常费用材料",
      status: missingDocuments.some((item) => ["航班取消/延误证明", "航司特殊处理公告", "改签记录"].includes(item))
        ? "needs_review"
        : statusFromDecision(decisionById["pd-disruption"]),
      reason: hasDisruptionExpense
        ? missingDocuments.length
          ? `已识别异常用车或延住费用，但还缺：${missingDocuments.join("、")}。`
          : "异常用车、航班证明、特殊处理公告和改签记录已能互相对应。"
        : "未识别异常用车费用；如无航班异常费用，可按普通差旅处理。",
      linkedDecisionIds: ["pd-disruption", "pd-liability"],
      requiredAction: missingDocuments.length ? "退回员工补充材料" : "财务核对责任归因和费用时间线",
      reviewerRole: "财务审核"
    },
    {
      id: "invoice-duplicate-check",
      title: "票据号与 OA 单据一致性",
      status: parsedDocuments.length ? "pass" : "needs_review",
      reason: parsedDocuments.length
        ? `已解析 ${parsedDocuments.length} 份材料，票据号可写回 OA 单据 ${claimId}。`
        : "当前只看到了文件名，缺少可解析票据号的材料样本。",
      linkedDecisionIds: ["pd-materials"],
      requiredAction: parsedDocuments.length ? "写回 OA 费用行并等待负责人确认" : "上传可解析的 PDF 或图片票据",
      reviewerRole: "财务审核"
    }
  ];

  const overallStatus: InvoiceComplianceResult["overallStatus"] = findings.some((finding) => finding.status === "failed")
    ? "failed"
    : findings.some((finding) => finding.status === "needs_review") || missingDocuments.length
      ? "needs_review"
      : "pass";
  const voucherVerification = buildVoucherVerification({ uploadedDocuments });
  const fxConversions = buildFxConversions({ trip, uploadedDocuments });
  const offPlatformRemediation = buildOffPlatformRemediation({
    trip,
    uploadedDocuments,
    policyDecisions
  });

  return {
    id: `invoice-check-${claimId}`,
    claimId,
    overallStatus,
    parsedDocuments,
    findings,
    missingDocuments,
    voucherVerification,
    fxConversions,
    offPlatformRemediation,
    nextActions: findings
      .filter((finding) => finding.status !== "pass")
      .map((finding) => finding.requiredAction)
      .concat(overallStatus === "pass" ? ["把核验结论写回 OA 审批意见"] : ["负责人确认前暂不写入正式知识库口径"]),
    oaWriteback: {
      targetSystem: "OA",
      status: overallStatus === "pass" ? "ready" : "waiting_confirmation",
      payloadPreview: {
        claimId,
        fareClass: trip.fareClass,
        hotelPriceRmb: trip.hotelPriceRmb,
        parsedDocumentCount: parsedDocuments.length,
        overallStatus
      }
    }
  };
}

type InvoiceComplianceInput = {
  trip: EmployeeTrip;
  uploadedDocuments: Array<string | UploadedDocument>;
  policyDecisions?: PolicyDecision[];
  claimId?: string;
};

type LlmInvoiceComplianceResult = Partial<InvoiceComplianceResult>;

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function sanitizeParsedFields(value: unknown): Record<string, string | number | boolean> {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string | number | boolean] =>
      ["string", "number", "boolean"].includes(typeof entry[1])
    )
  );
}

function normalizeDocument(value: unknown, index: number): InvoiceDocument | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<InvoiceDocument>;
  const fileName = typeof item.fileName === "string" ? item.fileName : "";
  if (!fileName.trim()) return null;
  return {
    id: typeof item.id === "string" && item.id ? item.id : `llm-invoice-${index + 1}`,
    fileName,
    documentType: documentTypes.includes(item.documentType as InvoiceDocument["documentType"])
      ? (item.documentType as InvoiceDocument["documentType"])
      : "other",
    issuer: typeof item.issuer === "string" ? item.issuer : "待核验",
    invoiceNo: typeof item.invoiceNo === "string" ? item.invoiceNo : undefined,
    amountRmb: typeof item.amountRmb === "number" ? item.amountRmb : 0,
    serviceDate: typeof item.serviceDate === "string" ? item.serviceDate : "",
    parsedFields: sanitizeParsedFields(item.parsedFields)
  };
}

function normalizeFinding(value: unknown, index: number): InvoiceComplianceFinding | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<InvoiceComplianceFinding>;
  const title = typeof item.title === "string" ? item.title : "";
  if (!title.trim()) return null;
  return {
    id: typeof item.id === "string" && item.id ? item.id : `llm-invoice-finding-${index + 1}`,
    title,
    status: findingStatuses.includes(item.status as InvoiceComplianceFinding["status"])
      ? (item.status as InvoiceComplianceFinding["status"])
      : "needs_review",
    reason: typeof item.reason === "string" ? item.reason : "需人工复核。",
    linkedDecisionIds: asStringArray(item.linkedDecisionIds),
    requiredAction: typeof item.requiredAction === "string" ? item.requiredAction : "人工复核",
    reviewerRole: typeof item.reviewerRole === "string" ? item.reviewerRole : "财务审核"
  };
}

function guardOverallStatus(fallback: InvoiceComplianceResult, proposed?: InvoiceComplianceResult["overallStatus"]) {
  if (fallback.overallStatus === "failed") return "failed";
  if (fallback.overallStatus === "needs_review" && proposed === "pass") return "needs_review";
  return proposed && overallStatuses.includes(proposed) ? proposed : fallback.overallStatus;
}

function mergeInvoiceCompliance(fallback: InvoiceComplianceResult, llm: LlmInvoiceComplianceResult): InvoiceComplianceResult {
  const parsedDocuments = Array.isArray(llm.parsedDocuments)
    ? llm.parsedDocuments.map(normalizeDocument).filter((item): item is InvoiceDocument => Boolean(item))
    : [];
  const findings = Array.isArray(llm.findings)
    ? llm.findings.map(normalizeFinding).filter((item): item is InvoiceComplianceFinding => Boolean(item))
    : [];
  const overallStatus = guardOverallStatus(fallback, llm.overallStatus);
  return {
    ...fallback,
    overallStatus,
    parsedDocuments: parsedDocuments.length ? parsedDocuments : fallback.parsedDocuments,
    findings: findings.length ? findings : fallback.findings,
    missingDocuments: asStringArray(llm.missingDocuments).length ? asStringArray(llm.missingDocuments) : fallback.missingDocuments,
    nextActions: asStringArray(llm.nextActions).length ? asStringArray(llm.nextActions) : fallback.nextActions,
    oaWriteback: {
      targetSystem: llm.oaWriteback?.targetSystem === "Expense" ? "Expense" : "OA",
      status: overallStatus === "pass" ? "ready" : "waiting_confirmation",
      payloadPreview: {
        ...fallback.oaWriteback.payloadPreview,
        ...(llm.oaWriteback?.payloadPreview ? sanitizeParsedFields(llm.oaWriteback.payloadPreview) : {}),
        overallStatus
      }
    }
  };
}

export async function runInvoiceCompliance(input: InvoiceComplianceInput): Promise<{
  result: InvoiceComplianceResult;
  fallbackActive: boolean;
  fallbackReason?: string;
}> {
  const fallback = checkInvoiceCompliance(input);
  const llm = await runOpenAiNextJson<LlmInvoiceComplianceResult>({
    fallback,
    instructions:
      "你是企业商旅票据解析和合规核验助手。使用 GPT 5.4 mini 基于服务单、上传文件名和政策判断生成 InvoiceComplianceResult JSON。不得声称已读取真实文件正文；只能基于文件名和已给字段做保守解析。不得放宽已有规则引擎的失败或需复核结论。",
    input: JSON.stringify({
      expectedShape: {
        id: "string",
        claimId: "string",
        overallStatus: "pass | needs_review | failed",
        parsedDocuments: [
          {
            id: "string",
            fileName: "string",
            documentType: "flight_itinerary | hotel_invoice | taxi_invoice | delay_certificate | special_handling_notice | other",
            issuer: "string",
            invoiceNo: "string optional",
            amountRmb: "number",
            serviceDate: "string",
            parsedFields: { key: "string | number | boolean" }
          }
        ],
        findings: [
          {
            id: "string",
            title: "string",
            status: "pass | needs_review | failed",
            reason: "string",
            linkedDecisionIds: ["string"],
            requiredAction: "string",
            reviewerRole: "string"
          }
        ],
        missingDocuments: ["string"],
        nextActions: ["string"],
        oaWriteback: {
          targetSystem: "OA | Expense",
          status: "ready | waiting_confirmation",
          payloadPreview: { key: "string | number | boolean" }
        }
      },
      hardBaseline: fallback,
      input
    }),
    timeoutMs: 45000
  });

  return {
    result: mergeInvoiceCompliance(fallback, llm.data),
    fallbackActive: llm.fallbackActive,
    fallbackReason: llm.fallbackReason
  };
}
