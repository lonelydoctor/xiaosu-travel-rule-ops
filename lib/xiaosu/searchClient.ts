import { getFallbackEvidence } from "@/lib/fallback";
import type { EvidenceCard } from "@/lib/types";

export interface SearchRequest {
  query: string;
  sorting?: "relevance" | "recency";
  filter?: Record<string, string>;
  timeoutMs?: number;
  retries?: number;
}

export interface SearchResponse {
  evidenceCards: EvidenceCard[];
  fallbackActive: boolean;
  fallbackReason?: string;
}

function withTimeout(ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { controller, timer };
}

type CloudswaySearchItem = {
  name?: string;
  url?: string;
  snippet?: string;
  mainText?: string;
  content?: string;
  siteName?: string;
  datePublished?: string;
  score?: number;
};

type CloudswaySearchResponse = {
  webPages?: {
    value?: CloudswaySearchItem[];
  };
};

function stableId(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

function clampConfidence(score: number | undefined) {
  if (typeof score !== "number" || Number.isNaN(score)) return 0.68;
  return Math.max(0.35, Math.min(0.95, score));
}

function toEvidenceCard(item: CloudswaySearchItem, query: string, index: number): EvidenceCard {
  const url = item.url || `cloudsway-search:${stableId(`${query}-${index}`)}`;
  const sourceId = `src-cloudsway-${stableId(url)}`;
  const excerpt = item.mainText || item.snippet || item.content?.slice(0, 480) || "Cloudsway Smart Search 返回了该查询的网页结果。";
  return {
    id: `ev-cloudsway-${stableId(`${query}-${url}-${index}`)}`,
    sourceId,
    title: item.name || item.siteName || `Smart Search result ${index + 1}`,
    claim: item.snippet || item.mainText || `该结果与查询“${query}”相关。`,
    excerpt,
    url,
    retrievedAt: new Date().toISOString(),
    confidence: clampConfidence(item.score),
    riskLevel: "medium",
    linkedRuleAtomIds: []
  };
}

function buildSearchUrl(endpoint: string, input: SearchRequest) {
  const url = new URL(endpoint);
  url.searchParams.set("q", input.query);
  url.searchParams.set("count", input.filter?.count ?? "5");
  url.searchParams.set("enableContent", input.filter?.enableContent ?? "false");
  url.searchParams.set("mainText", input.filter?.mainText ?? "false");
  if (input.filter?.freshness) url.searchParams.set("freshness", input.filter.freshness);
  if (input.filter?.sites) url.searchParams.set("sites", input.filter.sites);
  return url;
}

export async function searchXiaosu(input: SearchRequest): Promise<SearchResponse> {
  const endpoint = process.env.XIAOSU_SEARCH_ENDPOINT;
  const key = process.env.XIAOSU_SEARCH_API_KEY;
  const mockMode = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
  const retries = input.retries ?? 1;

  if (mockMode || !endpoint || !key) {
    return {
      evidenceCards: getFallbackEvidence("小宿检索配置缺失，已切到备用数据"),
      fallbackActive: true,
      fallbackReason: "小宿检索配置缺失，已切到备用数据"
    };
  }

  let lastError = "";
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const { controller, timer } = withTimeout(input.timeoutMs ?? 6000);
    try {
      const response = await fetch(buildSearchUrl(endpoint, input), {
        method: "GET",
        signal: controller.signal,
        headers: {
          authorization: key,
          pragma: "no-cache"
        }
      });
      clearTimeout(timer);
      if (!response.ok) {
        throw new Error(`小宿检索接口返回 ${response.status}`);
      }
      const data = (await response.json()) as CloudswaySearchResponse & { evidenceCards?: EvidenceCard[]; results?: EvidenceCard[] };
      const evidenceCards =
        data.evidenceCards ??
        data.results ??
        data.webPages?.value?.map((item, index) => toEvidenceCard(item, input.query, index)) ??
        [];
      if (!Array.isArray(evidenceCards) || evidenceCards.length === 0) {
        throw new Error("小宿检索接口未返回证据");
      }
      return { evidenceCards, fallbackActive: false };
    } catch (error) {
      clearTimeout(timer);
      lastError = error instanceof Error ? error.message : "未知检索错误";
      console.error("[xiaosu-search]", { query: input.query, attempt, error: lastError });
    }
  }

  return {
    evidenceCards: getFallbackEvidence(`已切到备用数据：${lastError}`),
    fallbackActive: true,
    fallbackReason: `已切到备用数据：${lastError}`
  };
}
