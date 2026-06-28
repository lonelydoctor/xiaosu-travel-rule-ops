import oaContext from "@/data/mock/oa_context.json";

export async function GET() {
  return Response.json({
    mode: "mock",
    fallbackActive: true,
    fallbackReason: "已读取 OA 单据上下文。",
    context: oaContext
  });
}

export async function POST() {
  return GET();
}
