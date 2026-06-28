import { buildEvidencePack } from "@/lib/orchestrator/evidencePackBuilder";
import { runResearch } from "@/lib/orchestrator/researchOrchestrator";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const result = await runResearch(body);
    return Response.json({
      ...result,
      expenseEvidencePack: buildEvidencePack(result)
    });
  } catch (error) {
    const { getFallbackAssessment } = await import("@/lib/fallback");
    return Response.json(getFallbackAssessment(error instanceof Error ? error.message : "pack generation failed"));
  }
}
