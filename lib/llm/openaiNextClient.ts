type LlmJsonRequest<T> = {
  instructions: string;
  input: string;
  fallback: T;
  timeoutMs?: number;
  retries?: number;
};

export type LlmJsonResponse<T> = {
  data: T;
  fallbackActive: boolean;
  fallbackReason?: string;
};

type ResponsesApiOutput = {
  output_text?: string;
  output?: Array<{
    content?: Array<{ text?: string; type?: string }>;
  }>;
  choices?: Array<{ message?: { content?: string } }>;
};

function withTimeout(ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { controller, timer };
}

function chatCompletionsEndpoint(baseUrl: string) {
  const normalized = baseUrl.replace(/\/+$/, "");
  return normalized.endsWith("/v1") ? `${normalized}/chat/completions` : `${normalized}/v1/chat/completions`;
}

function textFromResponse(data: ResponsesApiOutput) {
  if (typeof data.output_text === "string") return data.output_text;
  const content = data.choices?.[0]?.message?.content;
  if (content) return content;
  return data.output?.flatMap((item) => item.content ?? []).map((item) => item.text).filter(Boolean).join("\n") ?? "";
}

function parseJson<T>(text: string): T {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1)) as T;
    throw new Error("LLM 接口未返回可解析 JSON");
  }
}

export async function runOpenAiNextJson<T>(request: LlmJsonRequest<T>): Promise<LlmJsonResponse<T>> {
  const baseUrl = process.env.LLM_API_BASE_URL;
  const key = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL ?? "gpt-5.4-mini";
  const mockMode = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

  if (mockMode || !baseUrl || !key) {
    return {
      data: request.fallback,
      fallbackActive: true,
      fallbackReason: "通用 LLM 配置缺失或沙箱模式开启，已使用备用数据"
    };
  }

  const attempts = Math.max(1, (request.retries ?? 1) + 1);
  let lastError = "未知 LLM 错误";

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const { controller, timer } = withTimeout(request.timeoutMs ?? 45000);
    try {
      const response = await fetch(chatCompletionsEndpoint(baseUrl), {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${key}`
        },
        body: JSON.stringify({
          model,
          stream: false,
          messages: [
            {
              role: "system",
              content: `${request.instructions}\n\n只返回严格 JSON，不要返回 Markdown。`
            },
            {
              role: "user",
              content: request.input
            }
          ]
        })
      });
      clearTimeout(timer);
      if (!response.ok) {
        throw new Error(`通用 LLM 接口返回 ${response.status}`);
      }
      return {
        data: parseJson<T>(textFromResponse((await response.json()) as ResponsesApiOutput)),
        fallbackActive: false
      };
    } catch (error) {
      clearTimeout(timer);
      lastError = error instanceof Error ? error.message : "未知 LLM 错误";
    }
  }

  console.error("[llm-openai-next]", { error: lastError });
  return {
    data: request.fallback,
    fallbackActive: true,
    fallbackReason: `已切到备用数据：${lastError}`
  };
}
