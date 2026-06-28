import { loadRefreshRunById, publishKnowledgeUpdate } from "@/lib/orchestrator/knowledgeAutomation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const refreshRun =
      body.refreshRun ??
      (typeof body.refreshRunId === "string" && body.refreshRunId.trim()
        ? await loadRefreshRunById(body.refreshRunId)
        : undefined);
    const result = await publishKnowledgeUpdate({
      refreshRun,
      validationResult: body.validationResult,
      approvedBy: typeof body.approvedBy === "string" ? body.approvedBy : undefined,
      approvalOverride: Boolean(body.approvalOverride),
      writeKnowledgeFiles: Boolean(body.writeKnowledgeFiles),
      dryRun: typeof body.dryRun === "boolean" ? body.dryRun : undefined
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
        fallbackReason: error instanceof Error ? error.message : "knowledge publish failed",
        result: null
      },
      { status: 500 }
    );
  }
}
