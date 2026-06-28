import { afterEach, describe, expect, it, vi } from "vitest";
import { runXiaosuAgent } from "@/lib/xiaosu/agentClient";
import { searchXiaosu } from "@/lib/xiaosu/searchClient";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
  vi.restoreAllMocks();
});

describe("xiaosu Cloudsway clients", () => {
  it("calls Smart Search with GET params and raw Authorization key", async () => {
    process.env.XIAOSU_SEARCH_ENDPOINT = "https://aisearchapi.cloudsway.net/api/search/smart";
    process.env.XIAOSU_SEARCH_API_KEY = "test-search-key";
    process.env.NEXT_PUBLIC_DEMO_MODE = "false";
    const fetchMock = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const requestUrl = new URL(String(url));
      expect(init?.method).toBe("GET");
      expect(init?.headers).toMatchObject({
        authorization: "test-search-key",
        pragma: "no-cache"
      });
      expect(requestUrl.searchParams.get("q")).toBe("南航 M 舱 退改签");
      expect(requestUrl.searchParams.get("count")).toBe("5");
      return new Response(
        JSON.stringify({
          webPages: {
            value: [
              {
                name: "南航票价规则",
                url: "https://www.csair.com/cn/tourguide/booking/orders/order/lists/",
                snippet: "M 舱属于经济舱票价产品。",
                siteName: "南航",
                score: 0.91
              }
            ]
          }
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await searchXiaosu({ query: "南航 M 舱 退改签" });

    expect(result.fallbackActive).toBe(false);
    expect(result.evidenceCards).toHaveLength(1);
    expect(result.evidenceCards[0].title).toBe("南航票价规则");
    expect(result.evidenceCards[0].confidence).toBe(0.91);
  });

  it("falls back when Smart Search returns no web results", async () => {
    process.env.XIAOSU_SEARCH_ENDPOINT = "https://aisearchapi.cloudsway.net/api/search/smart";
    process.env.XIAOSU_SEARCH_API_KEY = "test-search-key";
    process.env.NEXT_PUBLIC_DEMO_MODE = "false";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ webPages: { value: [] } }), { status: 200 }))
    );

    const result = await searchXiaosu({ query: "empty query", retries: 0 });

    expect(result.fallbackActive).toBe(true);
    expect(result.evidenceCards.length).toBeGreaterThan(0);
    expect(result.fallbackReason).toContain("已切到备用数据");
  });

  it("uses GPT 5.4 mini for deep_research rule extraction and parses JSON", async () => {
    process.env.LLM_API_BASE_URL = "https://api.openai-next.com";
    process.env.LLM_API_KEY = "test-llm-key";
    process.env.LLM_MODEL = "gpt-5.4-mini";
    process.env.NEXT_PUBLIC_DEMO_MODE = "false";
    const fetchMock = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      expect(String(url)).toBe("https://api.openai-next.com/v1/chat/completions");
      expect(init?.method).toBe("POST");
      expect(init?.headers).toMatchObject({
        "content-type": "application/json",
        authorization: "Bearer test-llm-key"
      });
      const body = JSON.parse(String(init?.body)) as { model: string; messages: Array<{ content: string }>; stream: boolean };
      expect(body.model).toBe("gpt-5.4-mini");
      expect(body.stream).toBe(false);
      expect(body.messages[1].content).toContain("sessionId: session-1");
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  ruleAtoms: [
                    {
                      id: "agent-rule-1",
                      domain: "airline",
                      sourceIds: ["src-live"],
                      ruleText: "M 舱按经济舱规则审核。",
                      effectiveDate: null,
                      conditions: ["M 舱"],
                      exceptions: [],
                      confidence: 0.82,
                      riskLevel: "medium",
                      humanReviewRequired: false
                    }
                  ]
                })
              }
            }
          ]
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await runXiaosuAgent({
      preset: "deep_research",
      sessionId: "session-1",
      memory: { city: "深圳" },
      messages: [{ role: "user", content: "抽取规则" }]
    });

    expect(result.fallbackActive).toBe(false);
    expect(result.ruleAtoms[0].id).toBe("agent-rule-1");
    expect(result.ruleAtoms[0].ruleText).toContain("M 舱");
  });

  it("falls back when GPT 5.4 mini rule extraction returns an error", async () => {
    process.env.LLM_API_BASE_URL = "https://api.openai-next.com";
    process.env.LLM_API_KEY = "test-llm-key";
    process.env.LLM_MODEL = "gpt-5.4-mini";
    process.env.NEXT_PUBLIC_DEMO_MODE = "false";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "rate limited" }), { status: 429 })));

    const result = await runXiaosuAgent({
      preset: "deep_research",
      messages: [{ role: "user", content: "抽取规则" }],
      timeoutMs: 1000
    });

    expect(result.fallbackActive).toBe(true);
    expect(result.ruleAtoms.length).toBeGreaterThan(0);
    expect(result.fallbackReason).toContain("通用 LLM 接口返回 429");
  });
});
