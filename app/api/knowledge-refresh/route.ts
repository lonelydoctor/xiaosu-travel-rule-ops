import { runKnowledgeRefresh } from "@/lib/orchestrator/knowledgeAutomation";
import type { RuleDomain } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const result = await runKnowledgeRefresh({
      topicId: typeof body.topicId === "string" ? body.topicId : undefined,
      domain: typeof body.domain === "string" ? (body.domain as RuleDomain) : undefined,
      queries: Array.isArray(body.queries) ? body.queries.filter((item: unknown): item is string => typeof item === "string") : undefined,
      limit: typeof body.limit === "number" ? body.limit : undefined,
      runMode: body.runMode === "live" || body.runMode === "mock" ? body.runMode : undefined
    });
    return Response.json({
      mode: result.mode,
      fallbackActive: result.fallbackActive,
      fallbackReason: result.fallbackReason ?? null,
      result
    });
  } catch (error) {
    return Response.json(
      {
        mode: "mock",
        fallbackActive: true,
        fallbackReason: error instanceof Error ? error.message : "knowledge refresh failed",
        result: null
      },
      { status: 500 }
    );
  }
}
