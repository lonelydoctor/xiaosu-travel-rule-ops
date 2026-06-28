import { describe, expect, it } from "vitest";
import { POST as researchPost } from "@/app/api/research/route";
import { checkInvoiceCompliance } from "@/lib/orchestrator/invoiceCompliance";
import { runResearch } from "@/lib/orchestrator/researchOrchestrator";

const completeDisruptionDocuments = [
  "电子客票行程单.pdf",
  "万豪万枫住宿发票.pdf",
  "航班取消通知截图.png",
  "航班取消证明.pdf",
  "航司特殊处理公告.pdf",
  "改签记录.pdf",
  "酒店延住订单.pdf",
  "打车发票.pdf"
];

describe("auxiliary travel features", () => {
  it("returns auxiliary readiness fields from /api/research", async () => {
    const response = await researchPost(
      new Request("http://localhost/api/research", {
        method: "POST",
        body: JSON.stringify({
          employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
          uploadedDocuments: completeDisruptionDocuments,
          question: "协议酒店满房时请给出替代酒店，并核验电子客票行程单。"
        })
      })
    );
    const result = await response.json();

    expect(result.travelReminders.length).toBeGreaterThan(0);
    expect(result.airportRisk.airport).toContain("深圳");
    expect(result.disruptionEmergencyPlan.status).toBe("ready_for_review");
    expect(result.hotelAlternatives.some((item: { status: string }) => item.status === "recommended")).toBe(true);
    expect(result.voucherVerification.some((item: { documentName: string; status: string }) => item.documentName === "电子客票行程单.pdf" && item.status === "verified")).toBe(true);
  });

  it("marks disruption emergency plan as missing materials when delay proof is absent", async () => {
    const result = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
      uploadedDocuments: [
        "电子客票行程单.pdf",
        "航班取消通知截图.png",
        "航司特殊处理公告.pdf",
        "改签记录.pdf",
        "酒店延住订单.pdf",
        "打车发票.pdf"
      ],
      question: "台风航班取消，需要生成航班异常应急材料。"
    });

    expect(result.disruptionEmergencyPlan?.status).toBe("materials_missing");
    expect(result.disruptionEmergencyPlan?.requiredDocuments).toContainEqual(
      expect.objectContaining({ name: "航班取消/延误证明", status: "missing" })
    );
  });

  it("moves disruption emergency plan to ready_for_review after materials are complete", async () => {
    const result = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
      uploadedDocuments: completeDisruptionDocuments,
      question: "航班异常材料已补齐，请复核。"
    });

    expect(result.disruptionEmergencyPlan?.status).toBe("ready_for_review");
    expect(result.disruptionEmergencyPlan?.requiredDocuments.every((item) => item.status === "ready")).toBe(true);
  });

  it("triggers off-platform remediation and lists approval, unavailable, and comparison materials", async () => {
    const result = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 720, bookingChannel: "off_platform" },
      uploadedDocuments: ["电子客票行程单.pdf"],
      question: "协议酒店满房后员工平台外散订，需要补救合规。"
    });
    const itemNames = result.offPlatformRemediation?.items.map((item) => item.name).join(" ");

    expect(result.offPlatformRemediation?.status).toBe("missing_evidence");
    expect(itemNames).toContain("审批记录");
    expect(itemNames).toContain("平台/TMC不可用证明");
    expect(itemNames).toContain("同日比价截图");
  });

  it("returns fx conversions for overseas receipts from invoice compliance", async () => {
    const research = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568, isInternational: true },
      uploadedDocuments: ["电子客票行程单.pdf", "海外 hotel receipt.pdf", "信用卡账单.pdf"],
      question: "海外 SGD 酒店 receipt 如何按企业汇率报销？"
    });
    const compliance = checkInvoiceCompliance({
      trip: research.employeeTrip,
      uploadedDocuments: ["电子客票行程单.pdf", "海外 hotel receipt.pdf", "信用卡账单.pdf"],
      policyDecisions: research.policyDecisions
    });

    expect(compliance.fxConversions?.[0]).toMatchObject({
      currency: "SGD",
      originalAmount: 320,
      rate: 5.36,
      status: "configured"
    });
    expect(compliance.fxConversions?.[0]?.convertedRmb).toBeCloseTo(1715.2, 1);
  });

  it("verifies electronic ticket itinerary in invoice compliance", async () => {
    const research = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
      uploadedDocuments: completeDisruptionDocuments,
      question: "请核验电子客票行程单。"
    });
    const compliance = checkInvoiceCompliance({
      trip: research.employeeTrip,
      uploadedDocuments: completeDisruptionDocuments,
      policyDecisions: research.policyDecisions
    });

    expect(compliance.voucherVerification).toContainEqual(
      expect.objectContaining({
        documentName: "电子客票行程单.pdf",
        status: "verified",
        voucherNo: "ETK2026062703152"
      })
    );
  });
});
