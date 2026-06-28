import { evaluateAgentRegressionWithLlm } from "@/lib/orchestrator/knowledgeAutomation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { result, fallbackActive, fallbackReason } = await evaluateAgentRegressionWithLlm({
      regressionTests: Array.isArray(body.regressionTests) ? body.regressionTests : undefined,
      agentAnswers: Array.isArray(body.agentAnswers) ? body.agentAnswers : undefined
    });
    return Response.json({
      mode: fallbackActive ? "mock" : "live",
      fallbackActive,
      fallbackReason: fallbackReason ?? null,
      result
    });
  } catch (error) {
    return Response.json(
      {
        mode: "mock",
        fallbackActive: true,
        fallbackReason: error instanceof Error ? error.message : "agent regression evaluation failed",
        result: null
      },
      { status: 500 }
    );
  }
}
