import { runKnowledgeIngestion, simulateKnowledgeIngestion } from "@/lib/orchestrator/knowledgeIngestion";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { result, fallbackActive, fallbackReason } = await runKnowledgeIngestion({
      fileName: body.fileName,
      sourceType: body.sourceType,
      uploadedBy: body.uploadedBy
    });
    return Response.json({
      mode: fallbackActive ? "mock" : "live",
      fallbackActive,
      fallbackReason,
      result
    });
  } catch (error) {
    return Response.json({
      mode: "mock",
      fallbackActive: true,
      fallbackReason: error instanceof Error ? error.message : "knowledge ingest failed",
      result: simulateKnowledgeIngestion()
    });
  }
}
