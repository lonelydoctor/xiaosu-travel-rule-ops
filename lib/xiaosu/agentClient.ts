import { getFallbackRules } from "@/lib/fallback";
import { runOpenAiNextJson } from "@/lib/llm/openaiNextClient";
import type { RiskLevel, RuleAtom, RuleDomain } from "@/lib/types";

export interface AgentMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AgentRequest {
  preset?: "deep_research";
  messages: AgentMessage[];
  sessionId?: string;
  memory?: Record<string, unknown>;
  timeoutMs?: number;
}

export interface AgentResponse {
  ruleAtoms: RuleAtom[];
  fallbackActive: boolean;
  fallbackReason?: string;
}

function withTimeout(ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { controller, timer };
}

type AgentApiResponse = {
  output_text?: string;
  ruleAtoms?: RuleAtom[];
  choices?: Array<{ message?: { content?: string } }>;
  output?: Array<{
    content?: Array<{ text?: string; type?: string }>;
  }>;
};

const validDomains: RuleDomain[] = [
  "airline",
  "airport",
  "fee",
  "hotel",
  "disruption",
  "invoice",
  "reimbursement",
  "ground_transport",
  "international",
  "knowledge_base"
];

const validRiskLevels: RiskLevel[] = ["low", "medium", "high", "critical", "unknown"];

function buildAgentInput(input: AgentRequest) {
  const messages = input.messages.map((message) => `${message.role}: ${message.content}`).join("\n\n");
  return [
    "你是企业商旅规则研究员。请基于输入服务单和证据抽取 RuleAtom JSON。",
    "只返回严格 JSON，不要返回 Markdown。JSON 顶层格式必须是 {\"ruleAtoms\": RuleAtom[]}。",
    "每个 RuleAtom 必须包含 id、domain、sourceIds、ruleText、conditions、exceptions、confidence、riskLevel、humanReviewRequired。",
    `sessionId: ${input.sessionId ?? "none"}`,
    `memory: ${JSON.stringify(input.memory ?? {})}`,
    messages
  ].join("\n\n");
}

function textFromResponse(data: AgentApiResponse) {
  if (typeof data.output_text === "string") return data.output_text;
  const content = data.choices?.[0]?.message?.content;
  if (content) return content;
  return data.output?.flatMap((item) => item.content ?? []).map((item) => item.text).filter(Boolean).join("\n") ?? "";
}

function extractJsonObject(text: string) {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as { ruleAtoms?: unknown[] };
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1)) as { ruleAtoms?: unknown[] };
    }
    return null;
  }
}

function asStringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function normalizeRuleAtom(value: unknown, index: number): RuleAtom | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<RuleAtom>;
  const ruleText = typeof item.ruleText === "string" ? item.ruleText : "";
  if (!ruleText.trim()) return null;
  const domain = validDomains.includes(item.domain as RuleDomain) ? (item.domain as RuleDomain) : "knowledge_base";
  const riskLevel = validRiskLevels.includes(item.riskLevel as RiskLevel) ? (item.riskLevel as RiskLevel) : "medium";
  return {
    id: typeof item.id === "string" && item.id.trim() ? item.id : `agent-rule-${index + 1}`,
    domain,
    title: typeof item.title === "string" ? item.title : undefined,
    sourceIds: asStringArray(item.sourceIds).length ? asStringArray(item.sourceIds) : ["src-cloudsway-agent"],
    ruleText,
    effectiveDate: typeof item.effectiveDate === "string" ? item.effectiveDate : null,
    expiryDate: typeof item.expiryDate === "string" ? item.expiryDate : null,
    applicableCarrier: typeof item.applicableCarrier === "string" ? item.applicableCarrier : undefined,
    applicableCity: typeof item.applicableCity === "string" ? item.applicableCity : undefined,
    applicableHotelBrand: typeof item.applicableHotelBrand === "string" ? item.applicableHotelBrand : undefined,
    applicableFareClass: typeof item.applicableFareClass === "string" ? item.applicableFareClass : undefined,
    conditions: asStringArray(item.conditions),
    exceptions: asStringArray(item.exceptions),
    requiredDocuments: asStringArray(item.requiredDocuments),
    decisionImpact: item.decisionImpact,
    confidence: typeof item.confidence === "number" ? Math.max(0, Math.min(1, item.confidence)) : 0.68,
    riskLevel,
    humanReviewRequired: Boolean(item.humanReviewRequired),
    coverageStatus: item.coverageStatus,
    lastReviewedAt: typeof item.lastReviewedAt === "string" ? item.lastReviewedAt : new Date().toISOString().slice(0, 10)
  };
}

function parseRuleAtoms(data: AgentApiResponse) {
  const direct = data.ruleAtoms ?? extractJsonObject(textFromResponse(data))?.ruleAtoms ?? [];
  return direct.map(normalizeRuleAtom).filter((item): item is RuleAtom => Boolean(item));
}

export async function runXiaosuAgent(input: AgentRequest): Promise<AgentResponse> {
  const mockMode = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
  const hasOpenAiNext = Boolean(process.env.LLM_API_BASE_URL && process.env.LLM_API_KEY);

  if (mockMode) {
    return {
      ruleAtoms: getFallbackRules("小宿深度研究配置缺失，已切到备用数据"),
      fallbackActive: true,
      fallbackReason: "小宿深度研究配置缺失，已切到备用数据"
    };
  }

  const fallback = { ruleAtoms: getFallbackRules("通用 LLM 深度研究不可用，已切到备用数据") };
  if (!hasOpenAiNext && process.env.XIAOSU_AGENT_ENDPOINT && process.env.XIAOSU_AGENT_API_KEY) {
    return runLegacyXiaosuAgent(input);
  }

  const llm = await runOpenAiNextJson<{ ruleAtoms?: unknown[] }>({
    fallback,
    instructions:
      "你是企业商旅规则研究员，使用 GPT 5.4 mini 基于输入服务单和证据抽取 RuleAtom JSON。必须保守：不能编造实时票规、公告有效期、柜台信息、汇率或房态；无法确认时降低 confidence 并设置 humanReviewRequired=true。",
    input: buildAgentInput(input),
    timeoutMs: input.timeoutMs ?? 90000,
    retries: 1
  });
  const ruleAtoms = parseRuleAtoms({ ruleAtoms: llm.data.ruleAtoms as RuleAtom[] | undefined });

  if (!llm.fallbackActive && ruleAtoms.length) {
    return { ruleAtoms, fallbackActive: false };
  }

  const reason =
    llm.fallbackReason ?? (!ruleAtoms.length ? "GPT 5.4 mini 未返回可用规则条目，已切到备用数据" : "通用 LLM 深度研究不可用，已切到备用数据");
  console.error("[rule-agent]", { error: reason });
  return {
    ruleAtoms: getFallbackRules(reason),
    fallbackActive: true,
    fallbackReason: reason
  };
}

export async function runLegacyXiaosuAgent(input: AgentRequest): Promise<AgentResponse> {
  const endpoint = process.env.XIAOSU_AGENT_ENDPOINT;
  const key = process.env.XIAOSU_AGENT_API_KEY;
  if (!endpoint || !key) {
    return {
      ruleAtoms: getFallbackRules("小宿深度研究配置缺失，已切到备用数据"),
      fallbackActive: true,
      fallbackReason: "小宿深度研究配置缺失，已切到备用数据"
    };
  }

  const { controller, timer } = withTimeout(input.timeoutMs ?? 9000);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${key}`
      },
      body: JSON.stringify({
        preset: "deep-research",
        input: buildAgentInput(input),
        stream: false,
        tools: [{ name: "smart_web_search", type: "search" }],
        memory: { enabled: true, read: true, write: false },
        language_preference: "zh"
      })
    });
    clearTimeout(timer);
    if (!response.ok) throw new Error(`小宿深度研究接口返回 ${response.status}`);
    const ruleAtoms = parseRuleAtoms((await response.json()) as AgentApiResponse);
    if (ruleAtoms.length) return { ruleAtoms, fallbackActive: false };
    throw new Error("小宿深度研究接口未返回规则条目");
  } catch (error) {
    clearTimeout(timer);
    const message = error instanceof Error ? error.message : "未知深度研究错误";
    return {
      ruleAtoms: getFallbackRules(`已切到备用数据：${message}`),
      fallbackActive: true,
      fallbackReason: `已切到备用数据：${message}`
    };
  }
}
