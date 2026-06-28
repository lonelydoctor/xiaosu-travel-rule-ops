"use client";

import { useState } from "react";
import { BookOpenCheck, FileUp, Loader2, Plus, ShieldCheck } from "lucide-react";
import type { KnowledgeIngestionResult } from "@/lib/types";

const sampleFiles = [
  { label: "2026员工商旅出行手册.pdf", sourceType: "company_policy_pdf" },
  { label: "2026差旅报销制度.pdf", sourceType: "company_policy_pdf" },
  { label: "南航台风特殊退改公告.pdf", sourceType: "airline_notice_pdf" },
  { label: "酒店集团品牌等级说明.pdf", sourceType: "hotel_brand_pdf" }
] as const;

export function KnowledgeIngestionPanel() {
  const [fileName, setFileName] = useState<string>(sampleFiles[0].label);
  const [sourceType, setSourceType] = useState<KnowledgeIngestionResult["document"]["sourceType"]>(sampleFiles[0].sourceType);
  const [loading, setLoading] = useState(false);
  const [ingestion, setIngestion] = useState<KnowledgeIngestionResult | null>(null);

  async function parsePdf() {
    setLoading(true);
    try {
      const response = await fetch("/api/knowledge-ingest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fileName, sourceType, uploadedBy: "行政负责人" })
      });
      const data = await response.json();
      setIngestion(data.result as KnowledgeIngestionResult);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
            <BookOpenCheck size={24} />
          </span>
          <div>
            <p className="text-sm font-bold text-indigo-700">知识库更新</p>
            <h2 className="mt-1 text-2xl font-bold text-ink">上传 PDF，解析后进入企业知识库</h2>
            <p className="mt-2 max-w-3xl leading-7 text-slate-600">
              行政、人力或客服负责人可以上传公司制度、航司公告和酒店资料。系统提取生效日期、适用城市、职级、材料要求和待确认负责人。
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={parsePdf}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white"
        >
          {loading ? <Loader2 className="animate-spin" size={17} /> : <Plus size={17} />}
          解析并生成更新
        </button>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[.82fr_1.18fr]">
        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          <label className="grid gap-2">
            <span className="text-sm font-bold text-slate-600">选择制度或公告 PDF</span>
            <select
              className="control-input"
              value={fileName}
              onChange={(event) => {
                const selected = sampleFiles.find((item) => item.label === event.target.value) ?? sampleFiles[0];
                setFileName(selected.label);
                setSourceType(selected.sourceType);
              }}
            >
              {sampleFiles.map((file) => (
                <option key={file.label} value={file.label}>
                  {file.label}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-4 grid gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <span className="flex items-center gap-2 text-sm font-bold text-slate-600">
              <FileUp size={17} />
              或选择本地 PDF
            </span>
            <input
              type="file"
              accept="application/pdf"
              className="text-sm text-slate-600"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) setFileName(file.name);
              }}
            />
            <span className="text-xs leading-5 text-slate-500">文件已进入解析队列，规则入库前需负责人确认。</span>
          </label>
          <div className="mt-4 grid gap-2">
            {["航司/酒店时效信息", "公司差旅制度", "报销材料要求", "客服问答口径", "智能客服测试题"].map((item) => (
              <div key={item} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">
                <ShieldCheck size={15} className="text-slate-500" />
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white/82 p-4">
          {ingestion ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-500">解析结果</p>
                  <h3 className="mt-1 text-xl font-bold text-ink">{ingestion.document.fileName}</h3>
                  <p className="mt-2 leading-7 text-slate-600">{ingestion.summary}</p>
                </div>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-bold text-amber-700">
                  {ingestion.confirmationRole}确认
                </span>
              </div>
              <div className="mt-4 grid gap-3">
                {ingestion.extractedRules.map((rule) => (
                  <div key={rule.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold text-ink">{rule.title}</p>
                      <span className="rounded-full bg-white px-2 py-1 text-xs font-bold text-slate-600">
                        置信度 {Math.round(rule.confidence * 100)}%
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{rule.ruleText}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-xl bg-indigo-50 p-3 text-sm font-semibold leading-6 text-indigo-800">
                影响范围：{ingestion.affectedKnowledgeAreas.join("、")}。确认后会更新员工问答、财务审核说明和客服测试题。
              </div>
            </>
          ) : (
            <div className="grid min-h-[310px] place-items-center rounded-xl bg-slate-50 p-6 text-center">
              <div>
                <BookOpenCheck className="mx-auto text-slate-400" size={38} />
                <p className="mt-3 text-lg font-bold text-ink">等待解析 PDF</p>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
                  点击“解析并生成更新”后，系统会展示提取出的规则、影响范围和负责人确认状态。
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
