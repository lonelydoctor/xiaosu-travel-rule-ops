"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  BookOpenCheck,
  Bot,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FileSearch,
  Gauge,
  GitBranch,
  Loader2,
  MessageSquareText,
  PlaneTakeoff,
  Play,
  ReceiptText,
  RotateCcw,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  UploadCloud,
  UserRound
} from "lucide-react";
import type { AssessmentResult, PolicyDecision } from "@/lib/types";
import { saveCompletedServiceCase, saveDraftServiceCase } from "@/lib/client/serviceCaseStore";
import { AgentRunEvidencePanel } from "./AgentRunEvidencePanel";
import { CabinClassResolver } from "./CabinClassResolver";
import { DisruptionEvidencePack } from "./DisruptionEvidencePack";
import { EmergencyActionPanel } from "./EmergencyActionPanel";
import { EnterpriseIMIntegrationPanel } from "./EnterpriseIMIntegrationPanel";
import { EvidenceCard } from "./EvidenceCard";
import { FinanceDecisionMatrix } from "./FinanceDecisionMatrix";
import { HotelBrandResolver } from "./HotelBrandResolver";
import { HotelAlternativePanel } from "./HotelAlternativePanel";
import { ImpactMap } from "./ImpactMap";
import { InternationalExpensePanel } from "./InternationalExpensePanel";
import { InvoiceCompliancePanel } from "./InvoiceCompliancePanel";
import { KnowledgeBaseAssistant } from "./KnowledgeBaseAssistant";
import { KnowledgeCoverageMatrix } from "./KnowledgeCoverageMatrix";
import { KnowledgeIngestionPanel } from "./KnowledgeIngestionPanel";
import { OAIntegrationPanel } from "./OAIntegrationPanel";
import { OAWritebackPreview } from "./OAWritebackPreview";
import { OffPlatformRemediationPanel } from "./OffPlatformRemediationPanel";
import { Panel } from "./shared";
import { RegressionTestTable } from "./RegressionTestTable";
import { ReleasePackSummary } from "./ReleasePackSummary";
import { ReleaseGatePanel } from "./ReleaseGatePanel";
import { ResearchTimeline } from "./ResearchTimeline";
import type { WorkbenchRole } from "./RoleSegmentedControl";
import { ROIWidget } from "./ROIWidget";
import { RuleAtomCard } from "./RuleAtomCard";
import { RuleOpsInbox } from "./RuleOpsInbox";
import { TravelReadinessPanel } from "./TravelReadinessPanel";
import { VoucherVerificationPanel } from "./VoucherVerificationPanel";

type FlowState = "draft" | "submitted" | "running" | "complete";

const uploadTemplates = [
  "电子客票行程单.pdf",
  "万豪万枫住宿发票.pdf",
  "航班取消通知截图.png",
  "航班取消证明.pdf",
  "航司特殊处理公告.pdf",
  "改签记录.pdf",
  "酒店延住订单.pdf",
  "打车发票.pdf",
  "平台不可用证明.pdf",
  "同日比价截图.png",
  "超标住宿审批记录.pdf",
  "海外 hotel receipt.pdf",
  "信用卡账单.pdf"
];

const stepLabels = ["服务单录入", "提交核验", "系统处理", "清单生成"];

const decisionStatusLabel: Record<PolicyDecision["status"], string> = {
  approved: "可通过",
  conditional: "可继续处理",
  needs_review: "需要确认",
  rejected: "不建议报销"
};

function unique(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}

function buildRouteText(fromCity: string, toCity: string) {
  return `${fromCity} → ${toCity}`;
}

function parseRouteText(routeText: string, fallback: AssessmentResult["employeeTrip"]) {
  const [fromCity, toCity] = routeText
    .split(/→|->|-|到/)
    .map((item) => item.trim())
    .filter(Boolean);
  return {
    fromCity: fromCity || fallback.fromCity,
    toCity: toCity || fallback.toCity
  };
}

function inferHotelGroup(hotelFullName: string, fallback: string) {
  const normalized = hotelFullName.toLowerCase();
  if (hotelFullName.includes("万豪") || normalized.includes("marriott")) return "万豪集团";
  if (hotelFullName.includes("希尔顿") || normalized.includes("hilton")) return "希尔顿集团";
  if (hotelFullName.includes("华住") || hotelFullName.includes("汉庭") || hotelFullName.includes("全季")) return "华住集团";
  if (hotelFullName.includes("锦江") || hotelFullName.includes("维也纳")) return "锦江酒店";
  return fallback;
}

function Field({
  label,
  children
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-2">
      <span className="text-sm font-bold text-slate-600">{label}</span>
      {children}
    </label>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
      <p className="text-sm font-semibold text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-ink">{value}</p>
    </div>
  );
}

function getDecision(result: AssessmentResult, id: string) {
  return result.policyDecisions.find((decision) => decision.id === id);
}

function getMissingDocuments(result: AssessmentResult) {
  return result.expenseEvidencePack.required_documents
    .filter((item) => item.startsWith("需补齐"))
    .map((item) => item.replace(/^需补齐：?/, ""));
}

function buildReminderItems({
  result,
  role,
  resultIsFresh,
  uploadedCount
}: {
  result: AssessmentResult;
  role: WorkbenchRole;
  resultIsFresh: boolean;
  uploadedCount: number;
}) {
  if (!resultIsFresh) {
    return [
      {
        title: "等待重新核验",
        detail: `当前已上传 ${uploadedCount} 份材料，需先运行规则核验后再生成待办。`
      }
    ];
  }

  const missingDocuments = getMissingDocuments(result);
  const actionable = result.policyDecisions
    .filter((decision) => decision.status === "needs_review" || decision.status === "rejected" || decision.humanReviewRequired)
    .map((decision) => ({
      title: decision.title,
      detail: decision.requiredActions[0] ?? decision.explanation,
      owner: decision.reviewerRole
    }));

  const materialItem = missingDocuments.length
    ? {
        title: "异常材料需补齐",
        detail: `还缺 ${missingDocuments.slice(0, 3).join("、")}`,
        owner: "员工/财务"
      }
    : result.policyDecisions.find((decision) => decision.id === "pd-disruption")?.humanReviewRequired
      ? {
          title: "异常材料已齐，等待责任归因确认",
          detail: "核对航班原因、改签记录、延住和打车费用时间线。",
          owner: "财务审核"
        }
      : null;

  const items = [
    ...(materialItem ? [materialItem] : []),
    ...actionable.filter((item) => item.title !== "航班异常费用证据")
  ];

  if (!items.length) {
    return [
      {
        title: role === "employee" ? "服务单可继续提交" : "暂无待确认风险",
        detail: role === "employee" ? "当前规则判断未发现阻断项。" : "可进入发布前确认和 OA 回写预览。"
      }
    ];
  }

  return items.slice(0, 4).map((item) => ({
    title: item.title,
    detail: item.owner ? `${item.owner}：${item.detail}` : item.detail
  }));
}

function SummaryItem({
  label,
  decision,
  detail
}: {
  label: string;
  decision?: PolicyDecision;
  detail?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-bold text-slate-500">{label}</p>
        {decision ? (
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${
            decision.status === "rejected"
              ? "bg-rose-50 text-rose-700"
              : decision.status === "needs_review"
                ? "bg-amber-50 text-amber-700"
                : "bg-emerald-50 text-emerald-700"
          }`}
          >
            {decisionStatusLabel[decision.status]}
          </span>
        ) : null}
      </div>
      <p className="mt-3 text-base font-semibold leading-7 text-ink">{detail ?? decision?.explanation}</p>
      {decision?.requiredActions.length ? (
        <ul className="mt-3 grid gap-1 text-sm leading-6 text-slate-600">
          {decision.requiredActions.slice(0, 3).map((action) => (
            <li key={action}>· {action}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function VerificationConclusionPanel({ result }: { result: AssessmentResult }) {
  const cabin = getDecision(result, "pd-cabin");
  const hotel = getDecision(result, "pd-hotel");
  const disruption = getDecision(result, "pd-disruption");
  const fee = getDecision(result, "pd-fee");
  const materials = getDecision(result, "pd-materials");
  const missingDocuments = getMissingDocuments(result);
  const reviewers = unique(result.policyDecisions.filter((decision) => decision.humanReviewRequired).map((decision) => decision.reviewerRole));
  const nextSteps = unique([
    ...(cabin?.requiredActions ?? []),
    ...(hotel?.requiredActions ?? []),
    ...(disruption?.requiredActions ?? []),
    ...(fee?.requiredActions ?? []),
    ...(materials?.requiredActions ?? []),
    result.releasePack.canRelease ? "确认后更新知识库和客服话术" : "知识库更新暂不发布，先处理待确认项"
  ]).slice(0, 5);

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-sky-700">本次处理结论</p>
          <h2 className="mt-1 text-3xl font-bold text-ink">能不能报、缺什么、谁确认</h2>
          <p className="mt-2 max-w-3xl leading-7 text-slate-600">
            根据当前服务单、上传材料和企业差旅政策生成。管理层可直接查看业务结论和后续处理动作。
          </p>
        </div>
        <span className={`rounded-full px-4 py-2 text-sm font-bold ${
          result.releasePack.canRelease ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
        }`}
        >
          知识库更新：{result.releasePack.canRelease ? "可进入发布前确认" : "暂不发布"}
        </span>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-4">
        <SummaryItem
          label={`机票结论 · ${result.employeeTrip.flightNo} / ${result.employeeTrip.fareClass} 舱`}
          decision={cabin}
        />
        <SummaryItem
          label={`酒店结论 · ${result.employeeTrip.toCity} ${result.employeeTrip.hotelPriceRmb} 元/晚`}
          decision={hotel}
        />
        <SummaryItem
          label="异常材料"
          decision={disruption}
          detail={missingDocuments.length ? `还缺：${missingDocuments.join("、")}` : "关键材料已上传，财务仍需核对责任归因和费用时间线。"}
        />
        <SummaryItem
          label="费用/材料风险"
          decision={materials ?? fee}
          detail={`${fee?.explanation ?? ""} ${materials?.explanation ?? ""}`.trim()}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[.8fr_1.2fr]">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-bold text-amber-900">需要谁确认</p>
          <p className="mt-2 text-lg font-bold text-amber-950">{reviewers.length ? reviewers.join("、") : "无需额外确认"}</p>
          <p className="mt-2 text-sm leading-6 text-amber-900">高风险费用和知识库更新需责任人确认。</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <p className="text-sm font-bold text-slate-500">下一步</p>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {nextSteps.map((step) => (
              <div key={step} className="rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold leading-6 text-slate-700">
                {step}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function PendingRecheckPanel({
  fareClass,
  hotelPrice,
  uploadedCount
}: {
  fareClass: string;
  hotelPrice: string;
  uploadedCount: number;
}) {
  return (
    <section className="surface-card rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-amber-700">
            <ShieldAlert size={22} />
          </span>
          <div>
            <p className="text-sm font-bold text-amber-800">当前输入已更新，需重新核验</p>
            <h2 className="mt-1 text-2xl font-bold text-amber-950">旧结论已暂停展示</h2>
            <p className="mt-2 max-w-3xl leading-7 text-amber-900">
              当前服务单输入为 {fareClass || "未填写"} 舱、酒店人民币 {hotelPrice || "0"} 元/晚、已上传 {uploadedCount} 份材料。
              请先提交核验单并运行规则雷达，再查看行前提醒、财务矩阵、知识库问答和 OA 回写建议。
            </p>
          </div>
        </div>
        <span className="rounded-full bg-white px-3 py-2 text-sm font-bold text-amber-800">等待重新运行</span>
      </div>
    </section>
  );
}

export function RuleVerificationWorkbench({
  initialResult,
  role = "employee"
}: {
  initialResult: AssessmentResult;
  role?: WorkbenchRole;
}) {
  const [flowState, setFlowState] = useState<FlowState>("draft");
  const activeRole = role;
  const [result, setResult] = useState(initialResult);
  const [lastAction, setLastAction] = useState("等待员工提交服务单，或管理员发起规则检查");
  const [uploaded, setUploaded] = useState<string[]>(uploadTemplates.slice(0, 3));
  const [employeeName, setEmployeeName] = useState(initialResult.employeeTrip.employeeName);
  const [employeeLevel, setEmployeeLevel] = useState(initialResult.employeeTrip.employeeLevel);
  const [routeText, setRouteText] = useState(buildRouteText(initialResult.employeeTrip.fromCity, initialResult.employeeTrip.toCity));
  const [travelDate, setTravelDate] = useState(initialResult.employeeTrip.travelDate);
  const [airlineName, setAirlineName] = useState(initialResult.employeeTrip.airline);
  const [flightNo, setFlightNo] = useState(initialResult.employeeTrip.flightNo);
  const [fareClass, setFareClass] = useState(initialResult.employeeTrip.fareClass);
  const [ticketPrice, setTicketPrice] = useState(String(initialResult.employeeTrip.ticketPriceRmb));
  const [hotelFullName, setHotelFullName] = useState(`${initialResult.employeeTrip.hotelGroup} ${initialResult.employeeTrip.hotelName}`);
  const [hotelPrice, setHotelPrice] = useState(String(initialResult.employeeTrip.hotelPriceRmb));
  const [question, setQuestion] = useState("请核验本次北京到深圳差旅的机票舱位、酒店品牌和航班异常报销证据。");
  const [managerWorkflow, setManagerWorkflow] = useState<string[]>([]);
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

  const progress = useMemo(() => {
    if (flowState === "draft") return 1;
    if (flowState === "submitted") return 2;
    if (flowState === "running") return 3;
    return 4;
  }, [flowState]);

  const missingDocuments = uploadTemplates.filter((file) => !uploaded.includes(file));
  const blockingTests = result.regressionTests.filter((test) => test.blockRelease).length;
  const reviewCount = result.humanReviewQueue.length;
  const visibleMissingDocuments = missingDocuments.slice(0, 5);
  const resultIsFresh = flowState === "complete";
  const sidebarReminders = buildReminderItems({
    result,
    role: activeRole,
    resultIsFresh,
    uploadedCount: uploaded.length
  });

  function completeManagerWorkflowStep(step: string) {
    setManagerWorkflow((current) => current.includes(step) ? current : [...current, step]);
  }

  function markInputChanged(
    message: string,
    override?: Partial<{
      fareClass: string;
      hotelPrice: string;
      question: string;
      uploaded: string[];
    }>
  ) {
    if (flowState === "complete" || flowState === "submitted") {
      setFlowState("draft");
    }
    saveDraftServiceCase({
      result,
      fareClass: override?.fareClass ?? fareClass,
      hotelPriceRmb: Number(override?.hotelPrice ?? hotelPrice) || result.employeeTrip.hotelPriceRmb,
      question: override?.question ?? question,
      uploadedDocuments: override?.uploaded ?? uploaded,
      reason: message
    });
    setLastAction(message);
  }

  async function submitRequest() {
    setFlowState("submitted");
    if (activeRole === "manager") completeManagerWorkflowStep("接收员工服务单");
    saveDraftServiceCase({
      result,
      fareClass,
      hotelPriceRmb: Number(hotelPrice) || result.employeeTrip.hotelPriceRmb,
      question,
      uploadedDocuments: uploaded,
      reason: "服务单已提交，等待规则核验"
    });
    setLastAction("服务单已进入待处理队列，可以开始规则核验");
  }

  async function submitAndRun() {
    setFlowState("submitted");
    setLastAction("服务单已提交，正在核对差旅规定和上传材料");
    await runRadar();
  }

  async function runRadar() {
    setFlowState("running");
    setLastAction("正在检索航司、酒店、航变和报销证据来源");
    const parsedRoute = parseRouteText(routeText, result.employeeTrip);
    const payload = {
      employeeTrip: {
        ...result.employeeTrip,
        employeeName,
        employeeLevel,
        fromCity: parsedRoute.fromCity,
        toCity: parsedRoute.toCity,
        travelDate,
        airline: airlineName,
        flightNo,
        fareClass,
        ticketPriceRmb: Number(ticketPrice) || result.employeeTrip.ticketPriceRmb,
        hotelName: hotelFullName,
        hotelGroup: inferHotelGroup(hotelFullName, result.employeeTrip.hotelGroup),
        hotelPriceRmb: Number(hotelPrice) || result.employeeTrip.hotelPriceRmb
      },
      question,
      uploadedDocuments: uploaded,
      runMode: demoMode ? "mock" : "live",
      scenarioToggles: {
        disruption: true,
        missingDocuments
      }
    };

    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = (await response.json()) as AssessmentResult;
      await new Promise((resolve) => setTimeout(resolve, 650));
      setResult(data);
      setEmployeeName(data.employeeTrip.employeeName);
      setEmployeeLevel(data.employeeTrip.employeeLevel);
      setRouteText(buildRouteText(data.employeeTrip.fromCity, data.employeeTrip.toCity));
      setTravelDate(data.employeeTrip.travelDate);
      setAirlineName(data.employeeTrip.airline);
      setFlightNo(data.employeeTrip.flightNo);
      setFareClass(data.employeeTrip.fareClass);
      setTicketPrice(String(data.employeeTrip.ticketPriceRmb));
      setHotelFullName(data.employeeTrip.hotelName);
      setHotelPrice(String(data.employeeTrip.hotelPriceRmb));
      saveCompletedServiceCase({
        result: data,
        question,
        uploadedDocuments: uploaded
      });
      setFlowState("complete");
      if (activeRole === "manager") completeManagerWorkflowStep("核查外部事实");
      setLastAction(data.fallbackActive ? "已采用规则库结果并完成核验" : "已完成规则核验和处理清单生成");
    } catch {
      setResult((current) => ({ ...current, fallbackActive: true, fallbackReason: "前端请求失败，页面保留当前本地样例结果。" }));
      setFlowState("draft");
      setLastAction("请求失败，请重新提交核验单");
    }
  }

  function reset() {
    setFlowState("draft");
    setResult(initialResult);
    setLastAction("等待员工提交服务单，或管理员发起规则检查");
    setUploaded(uploadTemplates.slice(0, 3));
    setEmployeeName(initialResult.employeeTrip.employeeName);
    setEmployeeLevel(initialResult.employeeTrip.employeeLevel);
    setRouteText(buildRouteText(initialResult.employeeTrip.fromCity, initialResult.employeeTrip.toCity));
    setTravelDate(initialResult.employeeTrip.travelDate);
    setAirlineName(initialResult.employeeTrip.airline);
    setFlightNo(initialResult.employeeTrip.flightNo);
    setFareClass(initialResult.employeeTrip.fareClass);
    setTicketPrice(String(initialResult.employeeTrip.ticketPriceRmb));
    setHotelFullName(`${initialResult.employeeTrip.hotelGroup} ${initialResult.employeeTrip.hotelName}`);
    setHotelPrice(String(initialResult.employeeTrip.hotelPriceRmb));
    setQuestion("请核验本次北京到深圳差旅的机票舱位、酒店品牌和航班异常报销证据。");
    setManagerWorkflow([]);
  }

  function addUpload() {
    const next = uploadTemplates.find((item) => !uploaded.includes(item));
    if (next) {
      const nextUploaded = [...uploaded, next];
      setUploaded(nextUploaded);
      if (activeRole === "manager") completeManagerWorkflowStep("解析补充材料");
      markInputChanged(`已添加材料：${next}`, { uploaded: nextUploaded });
    }
  }

  return (
    <section className="section-shell grid gap-6 py-6 lg:py-8">
      <div className="surface-card overflow-hidden rounded-2xl">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="p-6 lg:p-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="status-chip">
                <Bot size={15} />
                {activeRole === "employee" ? "差旅报销助手" : "管理员后台"}
              </span>
              <span className="status-chip">
                <ShieldCheck size={15} />
                规则判断
              </span>
              <span className="status-chip">
                <ClipboardCheck size={15} />
                待负责人确认
              </span>
              <span className="status-chip">
                {demoMode ? "规则库在线" : "实时接口"}
              </span>
            </div>
            <p className="mt-5 text-sm font-bold text-sky-700">
              {activeRole === "employee" ? "员工差旅自助服务" : "管理员后台 / 差旅规则管理"}
            </p>
            <h1 className="mt-5 text-4xl font-bold leading-tight text-ink lg:text-5xl">
              {activeRole === "employee" ? "差旅报销助手" : "差旅规则管理后台"}
            </h1>
            <p className="mt-4 max-w-4xl text-lg leading-8 text-slate-650">
              {activeRole === "employee"
                ? "上传行程和票据后，系统会告诉你能不能报、缺什么材料、下一步怎么处理。"
                : "维护制度、检查外部规则、审核异常单、确认知识库和客服测试发布。"}
            </p>
            <div className="mt-6 grid gap-3 md:grid-cols-4">
              {stepLabels.map((label, index) => (
                <div
                  key={label}
                  className={`rounded-xl border p-4 ${
                    index + 1 <= progress ? "border-sky-200 bg-sky-50 text-sky-800" : "border-slate-200 bg-white/70 text-slate-500"
                  }`}
                >
                  <p className="text-xs font-bold">0{index + 1}</p>
                  <p className="mt-2 font-bold">{label}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="relative min-h-[260px] overflow-hidden bg-sky-50">
            <img
              src="/agent-ops-hero.png"
              alt="规则智能体工作流"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/70 bg-white/84 p-4 shadow-glass backdrop-blur">
              <p className="text-sm font-semibold text-slate-500">当前状态</p>
              <p className="mt-1 font-bold text-ink">{lastAction}</p>
            </div>
          </div>
        </div>
      </div>

      {activeRole === "manager" ? (
        <>
          <OAIntegrationPanel />
          <EnterpriseIMIntegrationPanel result={result} resultIsFresh={resultIsFresh} />
        </>
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-[390px_minmax(0,1fr)_340px]">
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-50 text-sky-700">
              <UserRound size={22} />
            </span>
                <div>
                  <h2 className="text-2xl font-bold">{activeRole === "employee" ? "行程与报销单" : "待审核服务单"}</h2>
                  <p className="text-sm text-slate-500">
                    {activeRole === "employee" ? "上传行程后自动识别，填写本次报销信息" : "查看员工提交内容，作为异常复核依据"}
                  </p>
                </div>
          </div>

          <div className="mt-5 grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              <Field label="员工姓名">
                <input
                  className="control-input"
                  value={employeeName}
                  onChange={(event) => {
                    setEmployeeName(event.target.value);
                    markInputChanged("员工姓名已调整，请重新提交核验");
                  }}
                />
              </Field>
              <Field label="员工级别">
                <input
                  className="control-input"
                  value={employeeLevel}
                  onChange={(event) => {
                    setEmployeeLevel(event.target.value.toUpperCase());
                    markInputChanged("员工级别已调整，请重新提交核验");
                  }}
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              <Field label="出行路线">
                <input
                  className="control-input"
                  value={routeText}
                  placeholder="北京 → 深圳"
                  onChange={(event) => {
                    setRouteText(event.target.value);
                    markInputChanged("出行路线已调整，请重新提交核验");
                  }}
                />
              </Field>
              <Field label="出行日期">
                <input
                  className="control-input"
                  type="date"
                  value={travelDate}
                  onChange={(event) => {
                    setTravelDate(event.target.value);
                    markInputChanged("出行日期已调整，请重新提交核验");
                  }}
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              <Field label="航空公司">
                <input
                  className="control-input"
                  value={airlineName}
                  onChange={(event) => {
                    setAirlineName(event.target.value);
                    markInputChanged("航空公司已调整，请重新提交核验");
                  }}
                />
              </Field>
              <Field label="航班号">
                <input
                  className="control-input"
                  value={flightNo}
                  onChange={(event) => {
                    setFlightNo(event.target.value.toUpperCase());
                    markInputChanged("航班号已调整，请重新提交核验");
                  }}
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              <Field label="舱位字母">
                <input
                  className="control-input"
                  value={fareClass}
                  onChange={(event) => {
                    const nextFareClass = event.target.value.toUpperCase();
                    setFareClass(nextFareClass);
                    markInputChanged("舱位输入已调整，请重新提交核验", { fareClass: nextFareClass });
                  }}
                />
              </Field>
              <Field label="机票价格">
                <input
                  className="control-input"
                  value={`人民币 ${ticketPrice}`}
                  onChange={(event) => {
                    const nextTicketPrice = event.target.value.replace(/[^\d]/g, "");
                    setTicketPrice(nextTicketPrice);
                    markInputChanged("机票价格已调整，请重新提交核验");
                  }}
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              <Field label="酒店全称">
                <input
                  className="control-input"
                  value={hotelFullName}
                  onChange={(event) => {
                    setHotelFullName(event.target.value);
                    markInputChanged("酒店全称已调整，请重新提交核验");
                  }}
                />
              </Field>
              <Field label="酒店价格">
                <input
                  className="control-input"
                  value={`人民币 ${hotelPrice}/晚`}
                  onChange={(event) => {
                    const nextHotelPrice = event.target.value.replace(/[^\d]/g, "");
                    setHotelPrice(nextHotelPrice);
                    markInputChanged("酒店价格已调整，请重新提交核验", { hotelPrice: nextHotelPrice });
                  }}
                />
              </Field>
            </div>
            <Field label={activeRole === "employee" ? "想问的问题" : "管理员核查问题"}>
              <textarea
                value={question}
                onChange={(event) => {
                  const nextQuestion = event.target.value;
                  setQuestion(nextQuestion);
                  markInputChanged("核查问题已更新，请重新提交核验", { question: nextQuestion });
                }}
                className="control-input min-h-28 resize-y leading-7"
              />
            </Field>
            {activeRole === "employee" ? (
              <div className="rounded-xl border border-sky-100 bg-sky-50/70 p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-sky-800">
                  <ReceiptText size={17} />
                  报销单草稿
                </div>
                <div className="mt-3 grid gap-2 text-sm font-semibold text-slate-700">
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-white/80 px-3 py-2">
                    <span>交通费</span>
                    <span>机票 {Number(ticketPrice || 0).toLocaleString()} 元</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-white/80 px-3 py-2">
                    <span>住宿费</span>
                    <span>{Number(hotelPrice || 0).toLocaleString()} 元/晚</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-white/80 px-3 py-2">
                    <span>材料状态</span>
                    <span>{uploaded.length}/{uploadTemplates.length} 已上传</span>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="grid gap-5">
          <div className="surface-card rounded-2xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink text-white">
                  {activeRole === "employee" ? <MessageSquareText size={22} /> : <Bot size={22} />}
                </span>
                <div>
                  <h2 className="text-2xl font-bold">{activeRole === "employee" ? "询问规则助手" : "外部事实核查与审核流程"}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {activeRole === "employee"
                      ? "输入问题后，系统结合行程单、公司制度和航司酒店规则生成答复"
                      : "调用外部检索和深度研究，给管理员提供可核查依据"}
                  </p>
                </div>
              </div>
              <span className={`rounded-full px-3 py-2 text-sm font-bold ${flowState === "complete" ? "bg-emerald-50 text-emerald-700" : "bg-sky-50 text-sky-700"}`}>
                {flowState === "running" ? "处理中" : flowState === "complete" ? "已生成处理清单" : "待启动"}
              </span>
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-5">
              {(activeRole === "employee"
                ? [
                    { label: "读取行程", icon: FileSearch },
                    { label: "核对规定", icon: SearchCheck },
                    { label: "检查材料", icon: ClipboardCheck },
                    { label: "生成答复", icon: MessageSquareText },
                    { label: "提交审批", icon: ShieldCheck }
                  ]
                : [
                    { label: "外部检索", icon: SearchCheck },
                    { label: "深度研究", icon: FileSearch },
                    { label: "规则条目", icon: GitBranch },
                    { label: "规则判断", icon: Gauge },
                    { label: "发布状态", icon: ShieldCheck }
                  ]).map((item, index) => {
                const Icon = item.icon;
                const active = flowState === "running" || flowState === "complete" || index < progress;
                return (
                  <div key={item.label} className={`rounded-xl border p-3 ${active ? "border-sky-200 bg-sky-50" : "border-slate-200 bg-white/70"}`}>
                    <Icon className={active ? "text-sky-700" : "text-slate-400"} size={18} />
                    <p className="mt-3 text-sm font-bold">{item.label}</p>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-3">
              <Metric label="证据卡" value={resultIsFresh ? result.evidenceCards.length : "待核验"} />
              <Metric label="规则条目" value={resultIsFresh ? result.ruleAtoms.length : "待核验"} />
              <Metric label="需先处理" value={resultIsFresh ? blockingTests + reviewCount : "待核验"} />
            </div>

            {activeRole === "employee" ? (
              <div className="mt-5 rounded-xl border border-sky-100 bg-sky-50/75 p-4">
                <div className="flex items-start gap-3">
                  <MessageSquareText className="mt-1 text-sky-700" size={20} />
                  <div>
                    <p className="font-bold text-ink">询问规则助手</p>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      先填写左侧服务单和问题，点击“提交并获取核验答复”。核验完成后，下方会出现可追问的规则助手，答案会引用当前服务单、规则条目和证据资料。
                    </p>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-3">
              {activeRole === "employee" ? (
                <button
                  onClick={submitAndRun}
                  disabled={flowState === "running"}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-ink px-5 py-3 font-bold text-white shadow-lg shadow-slate-900/15 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {flowState === "running" ? <Loader2 className="animate-spin" size={18} /> : <MessageSquareText size={18} />}
                  提交并获取核验答复
                </button>
              ) : (
                <>
                  <button
                    onClick={submitRequest}
                    disabled={flowState !== "draft"}
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-ink px-5 py-3 font-bold text-white shadow-lg shadow-slate-900/15 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <PlaneTakeoff size={18} />
                    接收员工服务单
                  </button>
                  <button
                    onClick={runRadar}
                    disabled={flowState !== "submitted"}
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-sky-200 bg-white px-5 py-3 font-bold text-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {flowState === "running" ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} />}
                    核查外部事实
                  </button>
                </>
              )}
              <button
                onClick={reset}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700"
              >
                <RotateCcw size={18} />
                重置
              </button>
            </div>
          </div>

          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-700">
                <ClipboardCheck size={20} />
              </span>
                <div>
                  <h3 className="text-xl font-bold">常用场景</h3>
                <p className="text-sm text-slate-500">加载典型行程，快速核对舱位、酒店差标和异常材料状态</p>
                </div>
              </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setFareClass("M");
                  markInputChanged("已加载经济舱样例", { fareClass: "M" });
                }}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700"
              >
                加载经济舱样例
              </button>
              <button
                type="button"
                onClick={() => {
                  setFareClass("C");
                  markInputChanged("已加载商务舱超标样例", { fareClass: "C" });
                }}
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700"
              >
                加载商务舱超标样例
              </button>
              <button
                type="button"
                onClick={() => {
                  setFareClass("F");
                  markInputChanged("已加载头等舱超标样例", { fareClass: "F" });
                }}
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700"
              >
                加载头等舱超标样例
              </button>
              <button
                type="button"
                onClick={() => {
                  setHotelPrice("720");
                  markInputChanged("已加载酒店超差标样例", { hotelPrice: "720" });
                }}
                className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm font-bold text-orange-700"
              >
                加载酒店超差标样例
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploaded(uploadTemplates);
                  if (activeRole === "manager") completeManagerWorkflowStep("解析补充材料");
                  markInputChanged("已补齐异常材料", { uploaded: uploadTemplates });
                }}
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700"
              >
                补齐异常材料
              </button>
            </div>
          </div>

          {flowState === "submitted" ? (
            <div className="surface-card rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <FileSearch className="text-sky-700" />
                <div>
                  <h2 className="text-2xl font-bold">服务单已提交</h2>
                  <p className="mt-1 text-slate-600">
                    {activeRole === "employee"
                      ? "系统会核对公司差旅制度、航司舱位、酒店品牌和上传材料。"
                      : "下一步核查外部来源，整理航司、酒店、天气和航班异常相关依据。"}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {flowState === "running" ? (
            <div className="surface-card rounded-2xl p-5">
              <h2 className="text-2xl font-bold">正在核对外部规则</h2>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {["官方来源查询", "航司/酒店公告查询", "报销证据查询"].map((item) => (
                  <div key={item} className="flex items-center gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sky-800">
                    <Loader2 className="animate-spin" size={18} />
                    <span className="font-bold">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <aside className="grid gap-5">
          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-50 text-sky-700">
                  <UploadCloud size={22} />
                </span>
                <div>
                  <h2 className="text-xl font-bold">{activeRole === "employee" ? "上传行程与票据" : "材料解析状态"}</h2>
                  <p className="text-sm text-slate-500">{uploaded.length}/{uploadTemplates.length} 已上传</p>
                </div>
              </div>
              <button type="button" onClick={addUpload} className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-bold text-sky-700">
                添加
              </button>
            </div>
            <div className="mt-4 grid gap-2">
              {uploaded.map((file) => (
                <div key={file} className="rounded-xl border border-slate-200 bg-white/82 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2 text-sm font-bold text-slate-700">
                      <FileText className="shrink-0" size={16} />
                      <span className="truncate">{file}</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700">已解析</span>
                  </div>
                </div>
              ))}
              {visibleMissingDocuments.map((file) => (
                <div key={file} className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-amber-800">
                    <ShieldAlert size={16} />
                    待补齐：{file}
                  </div>
                </div>
              ))}
              {missingDocuments.length > visibleMissingDocuments.length ? (
                <div className="rounded-xl border border-slate-200 bg-white/82 p-3 text-sm font-bold text-slate-500">
                  另有 {missingDocuments.length - visibleMissingDocuments.length} 项材料可按需补充
                </div>
              ) : null}
            </div>
          </div>

          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <Bell size={22} />
              </span>
              <div>
                <h2 className="text-xl font-bold">{activeRole === "employee" ? "待办提醒" : "待负责人确认"}</h2>
                <p className="text-sm text-slate-500">
                  {activeRole === "employee" ? "需要补充或等待确认的事项" : "风险项按责任人确认"}
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-3">
              {sidebarReminders.map((item) => (
                <div key={item.title} className="rounded-xl border border-slate-200 bg-white/82 p-3">
                  <p className="font-bold text-ink">{item.title}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {!resultIsFresh ? (
        <PendingRecheckPanel fareClass={fareClass} hotelPrice={hotelPrice} uploadedCount={uploaded.length} />
      ) : null}

      {activeRole === "manager" || resultIsFresh ? (
        <>
          {activeRole === "employee" ? (
            <div className="grid gap-5">
              <VerificationConclusionPanel result={result} />
              <KnowledgeBaseAssistant result={result} />
              <TravelReadinessPanel result={result} />
              <div className="grid gap-5 xl:grid-cols-2">
                <EmergencyActionPanel result={result} />
                <HotelAlternativePanel result={result} />
              </div>
              <OffPlatformRemediationPanel result={result} />
              <InvoiceCompliancePanel result={result} uploadedDocuments={uploaded} />
            </div>
          ) : null}

          {activeRole === "manager" ? (
            <div className="grid gap-5">
              <section className="surface-card rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-sky-700">后台审核进度</p>
                    <h2 className="mt-1 text-2xl font-bold text-ink">从服务单到知识库更新</h2>
                    <p className="mt-2 leading-7 text-slate-600">
                      管理员按步骤接收服务单、核查外部事实、解析补充材料，并在发布前确认知识库和客服测试。
                    </p>
                  </div>
                  <span className="rounded-full bg-sky-50 px-3 py-2 text-sm font-bold text-sky-700">
                    {managerWorkflow.length}/4 已完成
                  </span>
                </div>
                <div className="mt-5 grid gap-3 md:grid-cols-4">
                  {["接收员工服务单", "核查外部事实", "解析补充材料", "发布前确认"].map((step) => {
                    const completed = managerWorkflow.includes(step) || (step === "发布前确认" && resultIsFresh && result.releasePack.canRelease);
                    return (
                      <div
                        key={step}
                        className={`rounded-xl border p-4 ${
                          completed ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white/82 text-slate-600"
                        }`}
                      >
                        <CheckCircle2 size={18} />
                        <p className="mt-3 font-bold">{step}</p>
                        <p className="mt-1 text-sm leading-6">
                          {completed ? "已处理" : step === "发布前确认" ? "等待负责人处理阻断项" : "等待操作"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
              <div className="grid gap-5 xl:grid-cols-2">
                <KnowledgeIngestionPanel />
                <RuleOpsInbox result={result} />
              </div>
              <FinanceDecisionMatrix result={result} />
              <div className="grid gap-5 xl:grid-cols-2">
                <ReleaseGatePanel result={result} />
                <VoucherVerificationPanel result={result} />
              </div>
              <KnowledgeCoverageMatrix compact />
              <Panel title="客服问答测试">
                <RegressionTestTable tests={result.regressionTests} />
              </Panel>
              <InternationalExpensePanel result={result} />
              <OAWritebackPreview result={result} />
            </div>
          ) : null}
        </>
      ) : null}

      {flowState === "complete" ? (
        <>
          <div className={`surface-card rounded-2xl border p-5 ${result.fallbackActive ? "border-amber-200 bg-amber-50/80" : "border-emerald-200 bg-emerald-50/80"}`}>
            <div className="flex items-center gap-3">
              {result.fallbackActive ? <ShieldAlert className="text-amber-700" /> : <CheckCircle2 className="text-emerald-700" />}
              <div>
                <h2 className={`text-xl font-bold ${result.fallbackActive ? "text-amber-900" : "text-emerald-900"}`}>
                  {activeRole === "employee"
                    ? "核验结果已生成"
                    : result.fallbackActive ? "规则库核验已完成" : "实时接口已完成"}
                </h2>
                <p className={`mt-1 ${result.fallbackActive ? "text-amber-900" : "text-emerald-900"}`}>
                  {activeRole === "employee"
                    ? "请查看报销结论、待补材料和下一步处理建议。"
                    : result.fallbackActive ? result.fallbackReason : "外部规则检索、归纳和企业政策映射已完成。"}
                </p>
              </div>
            </div>
          </div>
          {activeRole === "manager" ? (
            <>
              <VerificationConclusionPanel result={result} />
              <AgentRunEvidencePanel result={result} />
              <Panel title="小宿检索与深度研究记录">
                <ResearchTimeline steps={result.timeline} />
              </Panel>
              <div className="grid gap-5 xl:grid-cols-2">
                <CabinClassResolver result={result} />
                <HotelBrandResolver result={result} />
              </div>
              <DisruptionEvidencePack result={result} />
              <ImpactMap findings={result.impactFindings} />
              <Panel title="证据资料与规则条目">
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="grid gap-3">
                    {result.evidenceCards.map((evidence) => <EvidenceCard key={evidence.id} evidence={evidence} />)}
                  </div>
                  <div className="grid gap-3">
                    {result.ruleAtoms.map((rule) => <RuleAtomCard key={rule.id} rule={rule} />)}
                  </div>
                </div>
              </Panel>
              <Panel title="智能客服测试：防止旧答案继续使用">
                <RegressionTestTable tests={result.regressionTests} />
              </Panel>
              <ROIWidget roi={result.roi} />
              <ReleasePackSummary releasePack={result.releasePack} />
            </>
          ) : null}
          <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
            <div className="flex items-center gap-3">
              <BadgeCheck className="text-emerald-600" />
              <p className="font-bold">服务单已生成处理清单，等待财务、差旅管理员和智能客服负责人确认。</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white">
              完成核验
              <ArrowRight size={16} />
            </span>
          </div>
        </>
      ) : (
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center gap-3 text-slate-650">
            <BadgeCheck className="text-slate-500" />
            <p className="font-semibold">核验结果、证据资料、收益估算和发布状态会在完成操作后显示，不在首屏提前展示结论。</p>
          </div>
        </div>
      )}
    </section>
  );
}
