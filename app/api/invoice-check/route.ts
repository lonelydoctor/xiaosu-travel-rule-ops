import sample from "@/data/mock/sample_assessment_result.json";
import type { AssessmentResult } from "@/lib/types";
import { runInvoiceCompliance } from "@/lib/orchestrator/invoiceCompliance";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const base = sample as AssessmentResult;
    const trip = { ...base.employeeTrip, ...(body.employeeTrip ?? {}) };
    const { result, fallbackActive, fallbackReason } = await runInvoiceCompliance({
      trip,
      uploadedDocuments: body.uploadedDocuments ?? [],
      policyDecisions: body.policyDecisions ?? base.policyDecisions,
      claimId: body.claimId
    });
    return Response.json({
      mode: fallbackActive ? "mock" : "live",
      fallbackActive,
      fallbackReason,
      result
    });
  } catch (error) {
    return Response.json(
      {
        mode: "mock",
        fallbackActive: true,
        fallbackReason: error instanceof Error ? error.message : "invoice check failed",
        result: null
      },
      { status: 200 }
    );
  }
}
