import { afterEach, describe, expect, it, vi } from "vitest";
import { runOpenAiNextJson } from "@/lib/llm/openaiNextClient";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
  vi.restoreAllMocks();
});

describe("OpenAI-compatible LLM client", () => {
  it("calls Chat Completions API with configured model and parses JSON", async () => {
    process.env.LLM_API_BASE_URL = "https://api.openai-next.com";
    process.env.LLM_API_KEY = "test-llm-key";
    process.env.LLM_MODEL = "gpt-5.4-mini";
    process.env.NEXT_PUBLIC_DEMO_MODE = "false";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
        expect(String(url)).toBe("https://api.openai-next.com/v1/chat/completions");
        expect(init?.method).toBe("POST");
        expect(init?.headers).toMatchObject({
          "content-type": "application/json",
          authorization: "Bearer test-llm-key"
        });
        const body = JSON.parse(String(init?.body)) as { model: string; messages: Array<{ content: string }> };
        expect(body.model).toBe("gpt-5.4-mini");
        expect(body.messages[0].content).toContain("只返回严格 JSON");
        return new Response(JSON.stringify({ choices: [{ message: { content: "{\"status\":\"ok\"}" } }] }), {
          status: 200,
          headers: { "content-type": "application/json" }
        });
      })
    );

    const result = await runOpenAiNextJson({
      instructions: "测试",
      input: "返回状态",
      fallback: { status: "fallback" }
    });

    expect(result.fallbackActive).toBe(false);
    expect(result.data.status).toBe("ok");
  });

  it("falls back when Chat Completions API returns non-JSON text", async () => {
    process.env.LLM_API_BASE_URL = "https://api.openai-next.com/v1";
    process.env.LLM_API_KEY = "test-llm-key";
    process.env.LLM_MODEL = "gpt-5.4-mini";
    process.env.NEXT_PUBLIC_DEMO_MODE = "false";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: "not json" } }] }), { status: 200 })));

    const result = await runOpenAiNextJson({
      instructions: "测试",
      input: "返回状态",
      fallback: { status: "fallback" },
      timeoutMs: 1000
    });

    expect(result.fallbackActive).toBe(true);
    expect(result.data.status).toBe("fallback");
    expect(result.fallbackReason).toContain("已切到备用数据");
  });
});
