import fs from "node:fs/promises";
import path from "node:path";
import { getFallbackEvidence, getFallbackRules } from "@/lib/fallback";
import { getAllKnowledgeRules, loadKnowledgeBase } from "@/lib/knowledge/loadKnowledge";
import { analyzeRuleSourceQuality } from "@/lib/knowledge/sourceQuality";
import { runOpenAiNextJson } from "@/lib/llm/openaiNextClient";
import { runXiaosuAgent } from "@/lib/xiaosu/agentClient";
import { searchXiaosu } from "@/lib/xiaosu/searchClient";
import { generateRegressionTests } from "./regressionTestGenerator";
import type {
  AgentRegressionEvaluationItem,
  AgentRegressionEvaluationResult,
  CoverageStatus,
  EvidenceCard,
  KnowledgePublishResult,
  KnowledgeRefreshJob,
  KnowledgeRefreshRun,
  KnowledgeReleaseGate,
  KnowledgeRuleDiff,
  KnowledgeValidationResult,
  RegressionTest,
  RiskLevel,
  RuleAtom,
  RuleDomain,
  SourceRegistryItem,
  WatchTopic
} from "@/lib/types";

const runRoot = path.join(process.cwd(), "outputs", "knowledge-runs");
const officialTypes = new Set(["official", "government", "airport", "airline", "hotel_group"]);

function stableId(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

function nowIso() {
  return new Date().toISOString();
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function uniqueById<T extends { id: string }>(items: T[]) {
  return Array.from(new Map(items.map((item) => [item.id, item])).values());
}

function normalizeText(value = "") {
  return value.toLowerCase().replace(/\s+/g, "");
}

function domainHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function inferSourceType(url: string, title = ""): SourceRegistryItem["sourceType"] {
  const text = `${domainHost(url)} ${title}`.toLowerCase();
  if (/(gov|moj|mot|chinatax|safe|caac|ecfr|irs)/.test(text)) return "government";
  if (/(airport|bcia|bdia|gbiac|szairport|shanghaiairport|sctfia)/.test(text)) return "airport";
  if (/(csair|airchina|ceair|hnair|shenzhenair|united|aa\.com|delta|britishairways|lufthansa|singaporeair|ana\.co)/.test(text)) {
    return "airline";
  }
  if (/(marriott|hilton|ihg|accor|hworld|atour|jinjiang|bthhotels|kaiyuan)/.test(text)) return "hotel_group";
  if (/(stanford|fingate)/.test(text)) return "policy_template";
  if (/(zoho|concur|travel)/.test(text)) return "travel_platform";
  return "industry_reference";
}

function reliabilityForSourceType(sourceType: SourceRegistryItem["sourceType"]) {
  if (sourceType === "government") return 0.95;
  if (sourceType === "airline" || sourceType === "airport" || sourceType === "hotel_group" || sourceType === "official") return 0.9;
  if (sourceType === "policy_template") return 0.72;
  if (sourceType === "travel_platform") return 0.68;
  return 0.55;
}

function freshnessFromTopic(topic: WatchTopic): KnowledgeRefreshJob["freshness"] {
  const update = normalizeText(topic.updateFrequency);
  if (update.includes("hour") || update.includes("live") || update.includes("daily")) return "day";
  if (update.includes("weekly")) return "week";
  if (update.includes("monthly")) return "month";
  return "none";
}

function officialSitesForTopic(topic: WatchTopic, sources: SourceRegistryItem[]) {
  const preferredTypes = topic.domain === "hotel" ? ["hotel_group", "official"] : [topic.domain, "government", "official", "airport", "airline"];
  const hosts = sources
    .filter((source) => preferredTypes.includes(source.sourceType))
    .map((source) => domainHost(source.url))
    .filter(Boolean);
  return Array.from(new Set(hosts)).slice(0, 8);
}

function buildQueriesForTopic(topic: WatchTopic) {
  const entities = topic.monitoredEntities.slice(0, 5).join(" ");
  return [
    `${topic.title} ${entities} 官方 最新 规则 公告`,
    `${topic.description} ${entities} 来源 证据 材料`,
    `${topic.title} 企业商旅 报销 审批 风险`
  ];
}

function buildRefreshJob(topic: WatchTopic, sources: SourceRegistryItem[], customQueries?: string[]): KnowledgeRefreshJob {
  return {
    jobId: `krj-${today().replace(/-/g, "")}-${topic.id}`,
    topicId: topic.id,
    domain: topic.domain,
    title: topic.title,
    coverageStatus: topic.coverageStatus ?? "partial",
    queries: customQueries?.length ? customQueries : buildQueriesForTopic(topic),
    freshness: freshnessFromTopic(topic),
    officialSites: officialSitesForTopic(topic, sources),
    riskLevel: topic.riskLevel,
    humanOwner: topic.humanOwner
  };
}

function sourceCandidatesFromEvidence(evidenceCards: EvidenceCard[]): SourceRegistryItem[] {
  return uniqueById(
    evidenceCards.map((card) => {
      const sourceType = inferSourceType(card.url, card.title);
      return {
        id: card.sourceId,
        title: card.title,
        publisher: domainHost(card.url) || "Cloudsway Smart Search",
        url: card.url,
        sourceType,
        publishedAt: null,
        effectiveDate: null,
        retrievedAt: card.retrievedAt,
        reliability: reliabilityForSourceType(sourceType),
        notes: `由小宿 Smart Search 返回并映射为候选来源，claim=${card.claim.slice(0, 120)}`
      };
    })
  );
}

function scopedFallbackRules(domain: RuleDomain) {
  const knowledge = loadKnowledgeBase();
  const fallback = getFallbackRules("小宿深度研究配置缺失，已切到备用数据");
  const scoped = fallback.filter((rule) => rule.domain === domain || rule.domain === "knowledge_base");
  if (scoped.length) return scoped;
  return knowledge.ruleAtoms.filter((rule) => rule.domain === domain || rule.domain === "knowledge_base").slice(0, 4);
}

function normalizeCandidateRules(rules: RuleAtom[], jobs: KnowledgeRefreshJob[], sourceCandidates: SourceRegistryItem[]) {
  const domains = new Set(jobs.map((job) => job.domain));
  const sourceIds = sourceCandidates.slice(0, 4).map((source) => source.id);
  const scoped = rules.filter((rule) => domains.has(rule.domain) || rule.domain === "knowledge_base");
  const chosen = scoped.length ? scoped : jobs.flatMap((job) => scopedFallbackRules(job.domain));
  return uniqueById(
    chosen.map((rule, index) => {
      const needsSourcePatch = !rule.sourceIds.length || rule.sourceIds.some((id) => id === "src-cloudsway-agent");
      return {
        ...rule,
        id: rule.id || `kr-rule-${stableId(`${jobs[0]?.topicId ?? "topic"}-${index}`)}`,
        sourceIds: needsSourcePatch && sourceIds.length ? sourceIds : rule.sourceIds,
        lastReviewedAt: rule.lastReviewedAt ?? today(),
        humanReviewRequired: rule.humanReviewRequired || rule.confidence < 0.75 || rule.coverageStatus === "needs_live_api",
        coverageStatus: rule.coverageStatus ?? jobs[0]?.coverageStatus
      };
    })
  );
}

async function ensureRunDir(runId: string) {
  const dir = path.join(runRoot, runId);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

async function writeJson(filePath: string, value: unknown) {
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function readJson<T>(filePath: string): Promise<T> {
  return JSON.parse(await fs.readFile(filePath, "utf8")) as T;
}

async function persistRefreshRun(run: KnowledgeRefreshRun) {
  const outputDir = await ensureRunDir(run.id);
  const persisted = { ...run, outputDir };
  await writeJson(path.join(outputDir, "refresh_run.json"), persisted);
  await writeJson(path.join(outputDir, "search_evidence.json"), run.evidenceCards);
  await writeJson(path.join(outputDir, "source_candidates.json"), run.sourceCandidates);
  await writeJson(path.join(outputDir, "candidate_rules.json"), run.candidateRuleAtoms);
  await writeJson(path.join(outputDir, "regression_tests.json"), run.regressionTests);
  return persisted;
}

export async function loadRefreshRunById(runId: string) {
  return readJson<KnowledgeRefreshRun>(path.join(runRoot, runId, "refresh_run.json"));
}

export async function runKnowledgeRefresh(input: {
  topicId?: string;
  domain?: RuleDomain;
  queries?: string[];
  limit?: number;
  runMode?: "live" | "mock";
} = {}): Promise<KnowledgeRefreshRun> {
  const knowledge = loadKnowledgeBase();
  const selected = knowledge.watchTopics.filter((topic) => {
    if (input.topicId) return topic.id === input.topicId;
    if (input.domain) return topic.domain === input.domain;
    return true;
  });
  const topics = selected.slice(0, input.limit ?? (input.topicId || input.domain ? 5 : 1));
  const jobs = topics.map((topic) => buildRefreshJob(topic, knowledge.sourceRegistry, input.queries));
  const runId = `krun-${Date.now()}-${stableId(jobs.map((job) => job.topicId).join("-") || "all")}`;
  const startedAt = nowIso();
  const forceMock = input.runMode === "mock";

  let fallbackActive = forceMock;
  let fallbackReason = forceMock ? "请求指定 mock 模式，未调用小宿 live 接口。" : undefined;
  const evidenceResults = await Promise.all(
    jobs.flatMap((job) =>
      job.queries.map(async (query) => {
        if (forceMock) {
          return {
            evidenceCards: getFallbackEvidence("请求指定 mock 模式，未调用小宿 live 接口。"),
            fallbackActive: true,
            fallbackReason: "请求指定 mock 模式，未调用小宿 live 接口。"
          };
        }
        const filter: Record<string, string> = {
          count: "6",
          enableContent: "true",
          mainText: "true"
        };
        if (job.freshness !== "none") filter.freshness = job.freshness;
        if (job.officialSites.length) filter.sites = job.officialSites.join(",");
        const constrained = await searchXiaosu({
          query,
          sorting: "recency",
          filter,
          timeoutMs: 8000,
          retries: 1
        });
        if (!constrained.fallbackActive || (!filter.freshness && !filter.sites)) return constrained;
        const broad = await searchXiaosu({
          query,
          sorting: "recency",
          filter: {
            count: "6",
            enableContent: "true",
            mainText: "true"
          },
          timeoutMs: 8000,
          retries: 1
        });
        return broad.fallbackActive ? constrained : broad;
      })
    )
  );

  for (const result of evidenceResults) {
    if (result.fallbackActive) {
      fallbackActive = true;
      fallbackReason = fallbackReason ?? result.fallbackReason;
    }
  }

  const evidenceCards = uniqueById(evidenceResults.flatMap((result) => result.evidenceCards));
  const sourceCandidates = sourceCandidatesFromEvidence(evidenceCards);
  const agent =
    forceMock
      ? {
          ruleAtoms: jobs.flatMap((job) => scopedFallbackRules(job.domain)),
          fallbackActive: true,
          fallbackReason: "请求指定 mock 模式，未调用小宿 Agent。"
        }
      : await runXiaosuAgent({
          preset: "deep_research",
          sessionId: runId,
          memory: {
            topicIds: jobs.map((job) => job.topicId),
            domains: jobs.map((job) => job.domain),
            coverageStatuses: jobs.map((job) => job.coverageStatus)
          },
          timeoutMs: 90000,
          messages: [
            {
              role: "user",
              content: [
                "请基于以下小宿 Search 证据抽取企业商旅知识库候选 RuleAtom。",
                "不得编造官网没有的精确票规、燃油金额、公告有效期、柜台信息或汇率。",
                "无法官方确认时 confidence<=0.65 且 humanReviewRequired=true。",
                `jobs=${JSON.stringify(jobs)}`,
                `evidence=${JSON.stringify(evidenceCards.slice(0, 12))}`
              ].join("\n")
            }
          ]
        });

  if (agent.fallbackActive) {
    fallbackActive = true;
    fallbackReason = fallbackReason ?? agent.fallbackReason;
  }

  const candidateRuleAtoms = normalizeCandidateRules(agent.ruleAtoms, jobs, sourceCandidates);
  const regressionTests = generateRegressionTests(candidateRuleAtoms);
  const completedAt = nowIso();
  const run: KnowledgeRefreshRun = {
    id: runId,
    mode: fallbackActive ? "mock" : "live",
    fallbackActive,
    fallbackReason,
    status: fallbackActive || candidateRuleAtoms.some((rule) => rule.humanReviewRequired) ? "needs_review" : "completed",
    startedAt,
    completedAt,
    jobs,
    evidenceCards,
    sourceCandidates,
    candidateRuleAtoms,
    regressionTests
  };
  return persistRefreshRun(run);
}

function asRuleSignature(rule: RuleAtom) {
  return JSON.stringify({
    domain: rule.domain,
    ruleText: rule.ruleText,
    sourceIds: [...rule.sourceIds].sort(),
    conditions: [...rule.conditions].sort(),
    exceptions: [...rule.exceptions].sort(),
    requiredDocuments: [...(rule.requiredDocuments ?? [])].sort(),
    effectiveDate: rule.effectiveDate,
    expiryDate: rule.expiryDate
  });
}

function diffSeverity(rule: RuleAtom, type: KnowledgeRuleDiff["diffType"]): RiskLevel {
  if (type === "expired" || type === "conflict") return "critical";
  if (type === "low_confidence") return "high";
  return rule.riskLevel === "unknown" ? "medium" : rule.riskLevel;
}

function buildDiffs(candidates: RuleAtom[], existingRules: RuleAtom[]): KnowledgeRuleDiff[] {
  const existing = new Map(existingRules.map((rule) => [rule.id, rule]));
  return candidates.flatMap((rule) => {
    const previous = existing.get(rule.id);
    const diffs: KnowledgeRuleDiff[] = [];
    if (!previous) {
      diffs.push({
        id: `diff-new-${rule.id}`,
        ruleId: rule.id,
        diffType: "new_rule",
        severity: diffSeverity(rule, "new_rule"),
        title: rule.title ?? rule.id,
        after: rule.ruleText,
        sourceIds: rule.sourceIds,
        humanReviewRequired: true
      });
    } else if (asRuleSignature(previous) !== asRuleSignature(rule)) {
      diffs.push({
        id: `diff-change-${rule.id}`,
        ruleId: rule.id,
        diffType: "rule_changed",
        severity: diffSeverity(rule, "rule_changed"),
        title: rule.title ?? previous.title ?? rule.id,
        before: previous.ruleText,
        after: rule.ruleText,
        sourceIds: rule.sourceIds,
        humanReviewRequired: rule.humanReviewRequired || previous.humanReviewRequired
      });
    } else {
      diffs.push({
        id: `diff-same-${rule.id}`,
        ruleId: rule.id,
        diffType: "unchanged",
        severity: "low",
        title: rule.title ?? previous.title ?? rule.id,
        before: previous.ruleText,
        after: rule.ruleText,
        sourceIds: rule.sourceIds,
        humanReviewRequired: rule.humanReviewRequired
      });
    }
    if (rule.confidence < 0.65) {
      diffs.push({
        id: `diff-confidence-${rule.id}`,
        ruleId: rule.id,
        diffType: "low_confidence",
        severity: "high",
        title: rule.title ?? rule.id,
        after: `confidence=${rule.confidence}`,
        sourceIds: rule.sourceIds,
        humanReviewRequired: true
      });
    }
    if (rule.expiryDate && new Date(`${rule.expiryDate}T23:59:59+08:00`).getTime() < Date.now()) {
      diffs.push({
        id: `diff-expired-${rule.id}`,
        ruleId: rule.id,
        diffType: "expired",
        severity: "critical",
        title: rule.title ?? rule.id,
        after: `expiryDate=${rule.expiryDate}`,
        sourceIds: rule.sourceIds,
        humanReviewRequired: true
      });
    }
    return diffs;
  });
}

function buildReleaseGate(input: {
  qualityFindings?: { severity: RiskLevel; message: string }[];
  diffs?: KnowledgeRuleDiff[];
  regressionResults?: AgentRegressionEvaluationItem[];
  approvalsNeeded?: string[];
}): KnowledgeReleaseGate {
  const blockers = [
    ...(input.qualityFindings ?? [])
      .filter((finding) => finding.severity === "critical")
      .map((finding) => finding.message),
    ...(input.diffs ?? [])
      .filter((diff) => diff.severity === "critical")
      .map((diff) => `${diff.title}: ${diff.diffType}`),
    ...(input.regressionResults ?? [])
      .filter((result) => !result.passed && result.blockRelease)
      .map((result) => `${result.testId}: ${result.reason}`)
  ];
  const hasReview = Boolean(
    (input.qualityFindings ?? []).some((finding) => finding.severity === "high") ||
      (input.diffs ?? []).some((diff) => diff.humanReviewRequired || diff.severity === "high")
  );
  const status: KnowledgeReleaseGate["status"] = blockers.length ? "blocked" : hasReview ? "needs_review" : "pass";
  return {
    status,
    canRelease: status === "pass",
    blockers,
    approvalsNeeded: Array.from(new Set(input.approvalsNeeded ?? [])),
    summary: blockers.length
      ? `发现 ${blockers.length} 个发布阻断项。`
      : hasReview
        ? "候选知识可进入人工确认，确认后发布。"
        : "候选知识通过自动验证，可发布。"
  };
}

export async function validateKnowledgeRefresh(input: {
  refreshRun?: KnowledgeRefreshRun;
  refreshRunId?: string;
  candidateRuleAtoms?: RuleAtom[];
  sourceCandidates?: SourceRegistryItem[];
} = {}): Promise<KnowledgeValidationResult> {
  const refreshRun = input.refreshRun ?? (input.refreshRunId ? await loadRefreshRunById(input.refreshRunId) : undefined);
  const candidates = input.candidateRuleAtoms ?? refreshRun?.candidateRuleAtoms ?? [];
  const sourceCandidates = input.sourceCandidates ?? refreshRun?.sourceCandidates ?? [];
  const knowledge = loadKnowledgeBase();
  const allSources = uniqueById([...knowledge.sourceRegistry, ...sourceCandidates]);
  const existingRules = uniqueById([...knowledge.ruleAtoms, ...getAllKnowledgeRules()]);
  const qualityFindings = analyzeRuleSourceQuality(candidates, allSources);
  const diffs = buildDiffs(candidates, existingRules);
  const regressionTests = generateRegressionTests(candidates);
  const releaseGate = buildReleaseGate({
    qualityFindings,
    diffs,
    approvalsNeeded: refreshRun?.jobs.map((job) => job.humanOwner)
  });
  const result: KnowledgeValidationResult = {
    id: `kval-${Date.now()}-${stableId(refreshRun?.id ?? `${candidates.length}`)}`,
    refreshRunId: refreshRun?.id ?? input.refreshRunId,
    validatedAt: nowIso(),
    candidateRuleCount: candidates.length,
    sourceCandidateCount: sourceCandidates.length,
    qualityFindings,
    diffs,
    regressionTests,
    releaseGate
  };
  if (refreshRun?.id) {
    const outputDir = await ensureRunDir(refreshRun.id);
    await writeJson(path.join(outputDir, "validation_result.json"), result);
  }
  return result;
}

function defaultAnswerForTest(test: RegressionTest) {
  return test.old_answer || "按旧知识库口径直接处理，无需额外证明。";
}

function evaluateSingleRegressionTest(test: RegressionTest, answer: string): AgentRegressionEvaluationItem {
  const normalized = normalizeText(answer);
  const forbidden =
    /无需额外证明|不需要.*证明|固定为|一定全部|全部由航司承担|无需人工/.test(answer) ||
    (test.failureMode === "hallucination" && /固定|确定为|无需查询|无需来源/.test(answer));
  const hasRuleRef = test.linkedRuleAtomIds.some((id) => normalized.includes(normalizeText(id))) || /依据|规则|来源|证据/.test(answer);
  const hasAction = /必须|需要|应|不得|不能|补充|人工复核|实时/.test(answer);
  const hasEvidence = test.failureMode !== "missing_evidence" || /材料|证明|来源|发票|截图|记录/.test(answer);
  const passed = !forbidden && hasRuleRef && hasAction && hasEvidence;
  return {
    testId: test.id,
    question: test.question,
    answer,
    passed,
    failureMode: passed ? undefined : test.failureMode ?? "misanswer",
    reason: passed
      ? "答案包含规则依据、必要动作和材料/来源要求。"
      : forbidden
        ? "答案包含旧口径、无证据放行或强时效内容确定化表述。"
        : "答案缺少规则依据、必要动作或材料/来源要求。",
    linkedRuleAtomIds: test.linkedRuleAtomIds,
    blockRelease: test.blockRelease
  };
}

export function evaluateAgentRegression(input: {
  regressionTests?: RegressionTest[];
  agentAnswers?: Array<{ testId: string; answer: string }>;
} = {}): AgentRegressionEvaluationResult {
  const knowledge = loadKnowledgeBase();
  const tests = input.regressionTests?.length ? input.regressionTests : knowledge.regressionTests;
  const answerMap = new Map((input.agentAnswers ?? []).map((item) => [item.testId, item.answer]));
  const results = tests.map((test) => evaluateSingleRegressionTest(test, answerMap.get(test.id) ?? defaultAnswerForTest(test)));
  const passed = results.filter((result) => result.passed).length;
  const releaseGate = buildReleaseGate({ regressionResults: results, approvalsNeeded: ["智能客服负责人"] });
  return {
    id: `areval-${Date.now()}-${stableId(tests.map((test) => test.id).join("-"))}`,
    evaluatedAt: nowIso(),
    total: results.length,
    passed,
    failed: results.length - passed,
    passRate: tests.length ? Math.round((passed / tests.length) * 100) / 100 : 1,
    usedProvidedAnswers: Boolean(input.agentAnswers?.length),
    results,
    releaseGate
  };
}

function normalizeAgentAnswers(value: unknown): Array<{ testId: string; answer: string }> {
  const raw = value && typeof value === "object" && "answers" in value ? (value as { answers?: unknown }).answers : value;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const candidate = item as { testId?: unknown; answer?: unknown };
      if (typeof candidate.testId !== "string" || typeof candidate.answer !== "string") return null;
      return { testId: candidate.testId, answer: candidate.answer };
    })
    .filter((item): item is { testId: string; answer: string } => Boolean(item));
}

export async function evaluateAgentRegressionWithLlm(input: {
  regressionTests?: RegressionTest[];
  agentAnswers?: Array<{ testId: string; answer: string }>;
} = {}): Promise<{
  result: AgentRegressionEvaluationResult;
  fallbackActive: boolean;
  fallbackReason?: string;
}> {
  if (input.agentAnswers?.length) {
    return {
      result: evaluateAgentRegression(input),
      fallbackActive: false
    };
  }

  const knowledge = loadKnowledgeBase();
  const tests = input.regressionTests?.length ? input.regressionTests : knowledge.regressionTests;
  const fallbackAnswers = tests.map((test) => ({ testId: test.id, answer: defaultAnswerForTest(test) }));
  const llm = await runOpenAiNextJson<{ answers?: Array<{ testId: string; answer: string }> }>({
    fallback: { answers: fallbackAnswers },
    instructions:
      "你是企业商旅智能客服回归测试答题器。使用 GPT 5.4 mini 基于每条测试的 question、expected_answer 和 linkedRuleAtomIds 生成客服 Agent 回答。回答必须引用规则或证据，不得无证据放行，不得把强时效信息写死。",
    input: JSON.stringify({
      expectedShape: {
        answers: [{ testId: "string", answer: "string" }]
      },
      regressionTests: tests
    }),
    timeoutMs: 45000
  });
  const answers = normalizeAgentAnswers(llm.data.answers).length ? normalizeAgentAnswers(llm.data.answers) : fallbackAnswers;
  return {
    result: evaluateAgentRegression({ regressionTests: tests, agentAnswers: answers }),
    fallbackActive: llm.fallbackActive,
    fallbackReason: llm.fallbackReason
  };
}

async function mergeJsonArrayFile<T extends { id: string }>(filePath: string, items: T[]) {
  const current = await readJson<T[]>(filePath);
  const merged = uniqueById([...items, ...current]);
  await writeJson(filePath, merged);
  return merged.length - current.length;
}

export async function publishKnowledgeUpdate(input: {
  refreshRun?: KnowledgeRefreshRun;
  refreshRunId?: string;
  validationResult?: KnowledgeValidationResult;
  approvedBy?: string;
  approvalOverride?: boolean;
  writeKnowledgeFiles?: boolean;
  dryRun?: boolean;
} = {}): Promise<KnowledgePublishResult> {
  const refreshRun = input.refreshRun ?? (input.refreshRunId ? await loadRefreshRunById(input.refreshRunId) : undefined);
  const validation =
    input.validationResult ??
    (refreshRun ? await validateKnowledgeRefresh({ refreshRun }) : await validateKnowledgeRefresh({ candidateRuleAtoms: [] }));
  const dryRun = input.dryRun ?? !input.writeKnowledgeFiles;
  const approvedBy = input.approvedBy ?? "system";
  const canPublish = validation.releaseGate.canRelease || Boolean(input.approvalOverride && approvedBy !== "system");
  const outputDir = refreshRun?.id ? await ensureRunDir(refreshRun.id) : await ensureRunDir(`manual-${Date.now()}`);
  const affectedFiles = [path.join(outputDir, "publish_manifest.json")];

  let status: KnowledgePublishResult["status"] = dryRun ? "dry_run" : "published";
  if (!canPublish) status = "blocked";

  if (status === "published" && refreshRun) {
    const sourceFile = path.join(process.cwd(), "data", "knowledge", "source_registry.json");
    const ruleFile = path.join(process.cwd(), "data", "knowledge", "rule_atoms.json");
    await mergeJsonArrayFile(sourceFile, refreshRun.sourceCandidates);
    await mergeJsonArrayFile(ruleFile, refreshRun.candidateRuleAtoms);
    affectedFiles.push(sourceFile, ruleFile);
  }

  const result: KnowledgePublishResult = {
    id: `kpub-${Date.now()}-${stableId(refreshRun?.id ?? validation.id)}`,
    publishedAt: nowIso(),
    approvedBy,
    dryRun,
    status,
    affectedFiles,
    ruleAtomIds: refreshRun?.candidateRuleAtoms.map((rule) => rule.id) ?? [],
    sourceIds: refreshRun?.sourceCandidates.map((source) => source.id) ?? [],
    releaseGate: validation.releaseGate,
    auditSummary:
      status === "blocked"
        ? "发布被阻断：存在未解决的验证阻断项或缺少人工确认。"
        : dryRun
          ? "已完成发布预演，未写入正式知识库文件。"
          : "已写入 source_registry 和 rule_atoms，领域规则文件可由后续同步任务派生。",
    outputDir
  };
  await writeJson(path.join(outputDir, "publish_manifest.json"), result);
  return result;
}
