import { NextResponse } from "next/server";
import channels from "@/data/mock/im_channels.json";
import sampleResult from "@/data/mock/sample_assessment_result.json";
import { buildKnowledgeAssistantAnswer } from "@/lib/orchestrator/knowledgeAssistantFallback";
import type {
  AssessmentResult,
  EnterpriseIMChannel,
  EnterpriseIMChannelConfig,
  EnterpriseIMReply,
  EnterpriseIMWebhookPayload,
  PolicyDecision
} from "@/lib/types";

const channelConfigs = channels as EnterpriseIMChannelConfig[];

const statusLabel: Record<PolicyDecision["status"], string> = {
  approved: "可通过",
  conditional: "可继续处理",
  needs_review: "需要负责人确认",
  rejected: "不建议报销"
};

function getChannel(id: EnterpriseIMChannel | string | undefined) {
  return channelConfigs.find((channel) => channel.id === id) ?? channelConfigs[0];
}

function getDecision(result: AssessmentResult, id: string) {
  return result.policyDecisions.find((decision) => decision.id === id);
}

function getMissingDocuments(result: AssessmentResult) {
  return result.expenseEvidencePack.required_documents
    .filter((document) => document.startsWith("需补齐"))
    .map((document) => document.replace(/^需补齐：?/, ""));
}

function cardStatus(decision?: PolicyDecision): EnterpriseIMReply["cards"][number]["status"] {
  if (!decision) return "info";
  if (decision.status === "rejected") return "blocked";
  if (decision.status === "needs_review") return "attention";
  return "ready";
}

function buildReply(payload: EnterpriseIMWebhookPayload, result: AssessmentResult): EnterpriseIMReply {
  const channel = getChannel(payload.channel);
  const answer = buildKnowledgeAssistantAnswer(payload.text, result);
  const cabin = getDecision(result, "pd-cabin");
  const hotel = getDecision(result, "pd-hotel");
  const disruption = getDecision(result, "pd-disruption");
  const missingDocuments = getMissingDocuments(result);
  const attachmentSummary = payload.attachments?.length
    ? `本次消息包含 ${payload.attachments.length} 个附件：${payload.attachments.slice(0, 4).join("、")}${payload.attachments.length > 4 ? "等" : ""}。`
    : "本次消息未包含附件。";

  return {
    channel: channel.id,
    channelName: channel.provider,
    conversationType: payload.conversationType ?? "direct",
    replyText: [
      `已按 ${payload.sender.name} 的服务单核验当前问题。`,
      answer.answer,
      missingDocuments.length ? `还缺材料：${missingDocuments.join("、")}。` : "关键材料已齐备，可进入负责人确认。",
      attachmentSummary
    ].join("\n"),
    cards: [
      {
        title: `机票舱位 · ${result.employeeTrip.flightNo} / ${result.employeeTrip.fareClass} 舱`,
        content: cabin ? `${statusLabel[cabin.status]}：${cabin.explanation}` : "未找到机票规则判断。",
        status: cardStatus(cabin)
      },
      {
        title: `酒店价格 · ${result.employeeTrip.toCity} ${result.employeeTrip.hotelPriceRmb} 元/晚`,
        content: hotel ? `${statusLabel[hotel.status]}：${hotel.explanation}` : "未找到酒店规则判断。",
        status: cardStatus(hotel)
      },
      {
        title: "航班异常材料",
        content: missingDocuments.length
          ? `还需补齐：${missingDocuments.join("、")}`
          : disruption?.explanation ?? "材料状态可进入复核。",
        status: missingDocuments.length ? "attention" : cardStatus(disruption)
      }
    ],
    nextActions: answer.nextSteps,
    references: {
      ruleIds: answer.ruleIds,
      evidenceIds: answer.evidenceIds,
      reviewerRole: answer.reviewerRole,
      confidence: answer.confidence
    },
    writebackPreview: {
      target: "IM",
      status: result.releasePack.canRelease ? "ready" : "waiting_confirmation",
      summary: result.releasePack.canRelease
        ? "可向员工发送核验摘要，并把知识库更新推送到发布前确认。"
        : "已生成待办摘要，高风险结论需在 OA 服务单确认。"
    }
  };
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json().catch(() => ({}))) as Partial<EnterpriseIMWebhookPayload>;
    const result = (payload.result ?? sampleResult) as AssessmentResult;
    const normalizedPayload: EnterpriseIMWebhookPayload = {
      channel: (payload.channel ?? "wecom") as EnterpriseIMChannel,
      sender: payload.sender ?? {
        id: "u-lin-che",
        name: result.employeeTrip.employeeName,
        role: "employee",
        department: result.employeeTrip.department
      },
      conversationType: payload.conversationType ?? "direct",
      text: payload.text || "当前舱位能报销吗？",
      attachments: payload.attachments ?? [],
      result
    };

    return NextResponse.json({
      mode: "mock",
      fallbackActive: false,
      fallbackReason: "企业 IM 消息已接收。",
      result: buildReply(normalizedPayload, result),
      channelConfigs
    });
  } catch (error) {
    const result = sampleResult as AssessmentResult;
    return NextResponse.json({
      mode: "mock",
      fallbackActive: true,
      fallbackReason: error instanceof Error ? error.message : "IM 消息解析失败，已使用最近一次服务单生成回复。",
      result: buildReply(
        {
          channel: "wecom",
          sender: {
            id: "u-lin-che",
            name: result.employeeTrip.employeeName,
            role: "employee",
            department: result.employeeTrip.department
          },
          conversationType: "direct",
          text: "当前舱位能报销吗？",
          attachments: [],
          result
        },
        result
      ),
      channelConfigs
    });
  }
}
