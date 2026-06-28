import { resolveEntities } from "@/lib/orchestrator/entityResolver";
import { runResearch } from "@/lib/orchestrator/researchOrchestrator";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const result = await runResearch(body);
    return Response.json({
      ...result,
      entities: resolveEntities(result.employeeTrip)
    });
  } catch (error) {
    const { getFallbackAssessment } = await import("@/lib/fallback");
    return Response.json(getFallbackAssessment(error instanceof Error ? error.message : "decision failed"));
  }
}
