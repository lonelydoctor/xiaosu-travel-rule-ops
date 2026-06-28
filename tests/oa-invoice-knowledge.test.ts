import { describe, expect, it } from "vitest";
import { runResearch } from "@/lib/orchestrator/researchOrchestrator";
import { checkInvoiceCompliance } from "@/lib/orchestrator/invoiceCompliance";
import { simulateKnowledgeIngestion } from "@/lib/orchestrator/knowledgeIngestion";
import { POST as imWebhookPost } from "@/app/api/im/webhook/route";

const fullDocuments = [
  "电子客票行程单.pdf",
  "万豪万枫住宿发票.pdf",
  "航班取消通知截图.png",
  "航班取消证明.pdf",
  "航司特殊处理公告.pdf",
  "改签记录.pdf",
  "酒店延住订单.pdf",
  "打车发票.pdf"
];

describe("OA embedded reimbursement workflow", () => {
  it("marks invoice check as waiting when disruption proof is missing", async () => {
    const result = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
      uploadedDocuments: ["电子客票行程单.pdf", "万豪万枫住宿发票.pdf", "航班取消通知截图.png"],
      question: "当前票据是否能继续提交？"
    });
    const compliance = checkInvoiceCompliance({
      trip: result.employeeTrip,
      uploadedDocuments: ["电子客票行程单.pdf", "万豪万枫住宿发票.pdf", "航班取消通知截图.png"],
      policyDecisions: result.policyDecisions
    });
    expect(compliance.overallStatus).toBe("needs_review");
    expect(compliance.missingDocuments).toContain("航班取消/延误证明");
  });

  it("passes invoice check when M cabin, hotel within cap, and disruption documents are complete", async () => {
    const result = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
      uploadedDocuments: fullDocuments,
      question: "材料补齐后是否能继续提交？"
    });
    const compliance = checkInvoiceCompliance({
      trip: result.employeeTrip,
      uploadedDocuments: fullDocuments,
      policyDecisions: result.policyDecisions
    });
    expect(compliance.overallStatus).toBe("pass");
    expect(compliance.oaWriteback.status).toBe("ready");
  });

  it("fails or holds invoice check when cabin and hotel are over policy", async () => {
    const result = await runResearch({
      employeeTrip: { fareClass: "C", hotelPriceRmb: 720 },
      uploadedDocuments: fullDocuments,
      question: "商务舱和酒店超差标是否可报？"
    });
    const compliance = checkInvoiceCompliance({
      trip: result.employeeTrip,
      uploadedDocuments: fullDocuments,
      policyDecisions: result.policyDecisions
    });
    expect(compliance.overallStatus).toBe("failed");
    expect(compliance.findings.some((finding) => finding.title.includes("机票") && finding.status === "failed")).toBe(true);
    expect(compliance.findings.some((finding) => finding.title.includes("酒店") && finding.status !== "pass")).toBe(true);
  });

  it("simulates PDF parsing into knowledge updates", () => {
    const result = simulateKnowledgeIngestion({
      fileName: "2026差旅报销制度.pdf",
      sourceType: "company_policy_pdf",
      uploadedBy: "人力负责人"
    });
    expect(result.parseStatus).toBe("parsed");
    expect(result.affectedKnowledgeAreas).toContain("报销规则");
    expect(result.extractedRules.length).toBeGreaterThan(0);
    expect(result.ingestionStatus).toBe("ready_to_confirm");
  });

  it("parses the employee travel handbook into richer knowledge updates", () => {
    const result = simulateKnowledgeIngestion({
      fileName: "2026员工商旅出行手册.pdf",
      sourceType: "company_policy_pdf",
      uploadedBy: "人力行政负责人"
    });
    expect(result.summary).toContain("员工商旅出行手册");
    expect(result.affectedKnowledgeAreas).toContain("智能客服测试");
    expect(result.extractedRules.some((rule) => rule.title.includes("客服回归测试"))).toBe(true);
  });

  it("returns enterprise IM cards from the same reimbursement result", async () => {
    const result = await runResearch({
      employeeTrip: { fareClass: "C", hotelPriceRmb: 720 },
      uploadedDocuments: ["电子客票行程单.pdf", "万豪万枫住宿发票.pdf", "航班取消通知截图.png"],
      question: "当前舱位和酒店能否报销？"
    });
    const response = await imWebhookPost(new Request("http://localhost/api/im/webhook", {
      method: "POST",
      body: JSON.stringify({
        channel: "feishu",
        conversationType: "group",
        sender: {
          id: "u-lin-che",
          name: "林澈",
          role: "employee",
          department: "销售部"
        },
        text: "当前舱位和酒店能否报销？",
        attachments: ["电子客票行程单.pdf", "万豪万枫住宿发票.pdf"],
        result
      })
    }));
    const data = await response.json();
    expect(data.result.channelName).toBe("飞书");
    expect(data.result.cards.length).toBeGreaterThanOrEqual(3);
    expect(data.result.cards.some((card: { content: string }) => card.content.includes("公务舱"))).toBe(true);
    expect(data.result.cards.some((card: { content: string }) => card.content.includes("720"))).toBe(true);
    expect(data.result.references.ruleIds.length).toBeGreaterThan(0);
    expect(data.result.writebackPreview.status).toBe("waiting_confirmation");
  });
});
