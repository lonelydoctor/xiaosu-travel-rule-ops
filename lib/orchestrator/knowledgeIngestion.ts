import knowledgeDocuments from "@/data/mock/knowledge_documents.json";
import { runOpenAiNextJson } from "@/lib/llm/openaiNextClient";
import type { KnowledgeIngestionResult } from "@/lib/types";

function normalize(value = "") {
  return value.toLowerCase().replace(/\s/g, "");
}

export function listKnowledgeIngestionSamples(): KnowledgeIngestionResult[] {
  return knowledgeDocuments as KnowledgeIngestionResult[];
}

export function simulateKnowledgeIngestion(input?: {
  fileName?: string;
  sourceType?: KnowledgeIngestionResult["document"]["sourceType"];
  uploadedBy?: string;
}): KnowledgeIngestionResult {
  const samples = listKnowledgeIngestionSamples();
  const fileName = input?.fileName ?? samples[0].document.fileName;
  const sourceType = input?.sourceType;
  const matched =
    samples.find((sample) => normalize(sample.document.fileName) === normalize(fileName)) ??
    samples.find((sample) => sourceType && sample.document.sourceType === sourceType) ??
    samples[0];

  return {
    ...matched,
    id: `ingest-${Date.now()}`,
    document: {
      ...matched.document,
      fileName,
      sourceType: sourceType ?? matched.document.sourceType,
      uploadedBy: input?.uploadedBy ?? matched.document.uploadedBy,
      uploadedAt: new Date().toISOString()
    },
    summary:
      matched.document.fileName === fileName
        ? matched.summary
        : `已按 ${matched.document.fileName} 的解析模板模拟处理 ${fileName}，生成待负责人确认的规则更新。`
  };
}

type KnowledgeIngestionInput = {
  fileName?: string;
  sourceType?: KnowledgeIngestionResult["document"]["sourceType"];
  uploadedBy?: string;
};

type LlmKnowledgeIngestion = Partial<
  Pick<
    KnowledgeIngestionResult,
    "parseStatus" | "extractedRules" | "affectedKnowledgeAreas" | "confirmationRole" | "ingestionStatus" | "summary"
  >
>;

export async function runKnowledgeIngestion(input?: KnowledgeIngestionInput): Promise<{
  result: KnowledgeIngestionResult;
  fallbackActive: boolean;
  fallbackReason?: string;
}> {
  const fallback = simulateKnowledgeIngestionFallback(input);
  const llm = await runOpenAiNextJson<LlmKnowledgeIngestion>({
    fallback: {
      parseStatus: fallback.parseStatus,
      extractedRules: fallback.extractedRules,
      affectedKnowledgeAreas: fallback.affectedKnowledgeAreas,
      confirmationRole: fallback.confirmationRole,
      ingestionStatus: fallback.ingestionStatus,
      summary: fallback.summary
    },
    instructions:
      "你是企业商旅规则文档解析助手。根据文件名、来源类型和上传人，生成知识库入库预览 JSON。不要声称已真实读取文件正文，只基于输入元数据和企业商旅规则场景做保守提取。",
    input: JSON.stringify({
      expectedShape: {
        parseStatus: "parsed | needs_review",
        extractedRules: [
          {
            id: "string",
            title: "string",
            domain: "airline | hotel | reimbursement | invoice | knowledge_base",
            ruleText: "string",
            effectiveDate: "string | null",
            confidence: "number 0-1",
            reviewRequired: "boolean"
          }
        ],
        affectedKnowledgeAreas: ["string"],
        confirmationRole: "string",
        ingestionStatus: "ready_to_confirm | ingested | needs_more_context",
        summary: "string"
      },
      document: {
        fileName: input?.fileName ?? fallback.document.fileName,
        sourceType: input?.sourceType ?? fallback.document.sourceType,
        uploadedBy: input?.uploadedBy ?? fallback.document.uploadedBy
      }
    }),
    timeoutMs: 45000
  });

  return {
    result: {
      ...fallback,
      parseStatus: llm.data.parseStatus ?? fallback.parseStatus,
      extractedRules: llm.data.extractedRules?.length ? llm.data.extractedRules : fallback.extractedRules,
      affectedKnowledgeAreas: llm.data.affectedKnowledgeAreas?.length ? llm.data.affectedKnowledgeAreas : fallback.affectedKnowledgeAreas,
      confirmationRole: llm.data.confirmationRole ?? fallback.confirmationRole,
      ingestionStatus: llm.data.ingestionStatus ?? fallback.ingestionStatus,
      summary: llm.data.summary ?? fallback.summary
    },
    fallbackActive: llm.fallbackActive,
    fallbackReason: llm.fallbackReason
  };
}

function simulateKnowledgeIngestionFallback(input?: KnowledgeIngestionInput) {
  return simulateKnowledgeIngestion(input);
}
