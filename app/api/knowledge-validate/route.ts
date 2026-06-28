import { loadRefreshRunById, validateKnowledgeRefresh } from "@/lib/orchestrator/knowledgeAutomation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const refreshRun =
      body.refreshRun ??
      (typeof body.refreshRunId === "string" && body.refreshRunId.trim()
        ? await loadRefreshRunById(body.refreshRunId)
        : undefined);
    const result = await validateKnowledgeRefresh({
      refreshRun,
      candidateRuleAtoms: Array.isArray(body.candidateRuleAtoms) ? body.candidateRuleAtoms : undefined,
      sourceCandidates: Array.isArray(body.sourceCandidates) ? body.sourceCandidates : undefined
    });
    return Response.json({
      mode: refreshRun?.mode ?? "mock",
      fallbackActive: Boolean(refreshRun?.fallbackActive),
      fallbackReason: refreshRun?.fallbackReason ?? null,
      result
    });
  } catch (error) {
    return Response.json(
      {
        mode: "mock",
        fallbackActive: true,
        fallbackReason: error instanceof Error ? error.message : "knowledge validation failed",
        result: null
      },
      { status: 500 }
    );
  }
}
