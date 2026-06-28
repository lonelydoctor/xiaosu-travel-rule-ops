import { describe, expect, it } from "vitest";
import { POST as knowledgeChatPost } from "@/app/api/knowledge-chat/route";
import { POST as researchPost } from "@/app/api/research/route";
import { runResearch } from "@/lib/orchestrator/researchOrchestrator";

const fullDocuments = [
  "电子客票行程单.pdf",
  "航班取消通知截图.png",
  "航班取消证明.pdf",
  "航司特殊处理公告.pdf",
  "改签记录.pdf",
  "酒店延住订单.pdf",
  "打车发票.pdf"
];

describe("policy decision engine", () => {
  it("returns conditional cabin decision for M economy fare class", async () => {
    const result = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
      uploadedDocuments: fullDocuments,
      question: "南航 M 舱是否符合经济舱政策？"
    });
    const decision = result.policyDecisions.find((item) => item.id === "pd-cabin");
    expect(result.cabinMapping.physicalCabin).toBe("economy");
    expect(decision?.status).toBe("conditional");
  });

  it("rejects or escalates C and F fare classes", async () => {
    const business = await runResearch({
      employeeTrip: { fareClass: "C", hotelPriceRmb: 568 },
      uploadedDocuments: fullDocuments,
      question: "南航 C 舱能否按经济舱报销？"
    });
    const first = await runResearch({
      employeeTrip: { fareClass: "F", hotelPriceRmb: 568 },
      uploadedDocuments: fullDocuments,
      question: "南航 F 舱能否按经济舱报销？"
    });
    expect(business.cabinMapping.physicalCabin).toBe("business");
    expect(["needs_review", "rejected"]).toContain(business.policyDecisions.find((item) => item.id === "pd-cabin")?.status);
    expect(first.cabinMapping.physicalCabin).toBe("first");
    expect(["needs_review", "rejected"]).toContain(first.policyDecisions.find((item) => item.id === "pd-cabin")?.status);
  });

  it("maps W as premium economy and keeps same physical economy changes out of upgrade violations", async () => {
    const premium = await runResearch({
      employeeTrip: { fareClass: "W", hotelPriceRmb: 568 },
      uploadedDocuments: fullDocuments,
      question: "南航 W 舱能否按经济舱报销？"
    });
    const economyChange = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
      uploadedDocuments: fullDocuments,
      question: "这次改签是否属于同一物理舱位内变更？"
    });
    expect(premium.cabinMapping.physicalCabin).toBe("premium_economy");
    expect(["needs_review", "rejected"]).toContain(premium.policyDecisions.find((item) => item.id === "pd-cabin")?.status);
    expect(economyChange.cabinMapping.physicalCabin).toBe("economy");
    expect(economyChange.cabinMapping.changeRule).toContain("同物理舱位");
    expect(economyChange.ruleAtoms.some((rule) => rule.id === "same-cabin-change-001" || rule.id === "ra-fare-001")).toBe(true);
  });

  it("keeps hotel 568 within Shenzhen cap and escalates hotel 720", async () => {
    const withinCap = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
      uploadedDocuments: fullDocuments,
      question: "酒店 568 是否超过深圳差标？"
    });
    const overCap = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 720 },
      uploadedDocuments: fullDocuments,
      question: "酒店 720 是否超过深圳差标？"
    });
    expect(withinCap.hotelBrandMapping.allowedByPolicy).toBe(true);
    expect(withinCap.policyDecisions.find((item) => item.id === "pd-hotel")?.status).toBe("conditional");
    expect(overCap.hotelBrandMapping.allowedByPolicy).toBe(false);
    expect(["needs_review", "rejected"]).toContain(overCap.policyDecisions.find((item) => item.id === "pd-hotel")?.status);
    expect(overCap.policyDecisions.find((item) => item.id === "pd-hotel")?.explanation).toContain("超过");
  });

  it("requires补件 when disruption proof is missing", async () => {
    const result = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
      uploadedDocuments: ["电子客票行程单.pdf", "航班取消通知截图.png"],
      question: "台风航班取消需要哪些材料？"
    });
    const decision = result.policyDecisions.find((item) => item.id === "pd-disruption");
    expect(decision?.status).toBe("needs_review");
    expect(result.expenseEvidencePack.required_documents.join(" ")).toContain("需补齐：航班取消/延误证明");
  });

  it("loads fee, airport, liability, off-platform, and international decisions", async () => {
    const result = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 720 },
      uploadedDocuments: ["电子客票行程单.pdf", "航班取消通知截图.png", "海外 hotel receipt.pdf", "信用卡账单.pdf"],
      question: "燃油附加费是否需要说明？航站楼柜台变化会影响误机责任吗？协议酒店满房后平台外散订和国际外币票据如何报销？"
    });
    const byId = Object.fromEntries(result.policyDecisions.map((decision) => [decision.id, decision]));
    expect(byId["pd-fee"].explanation).toContain("燃油附加费");
    expect(byId["pd-airport"].explanation).toContain("误机责任");
    expect(byId["pd-liability"].explanation).toContain("非承运人原因");
    expect(byId["pd-hotel-exception"].status).toBe("needs_review");
    expect(byId["pd-off-platform"].requiredDocuments?.join(" ")).toContain("付款凭证");
    expect(byId["pd-international"].explanation).toContain("汇率");
    expect(byId["pd-materials"].explanation).toContain("电子");
  });

  it("distinguishes carrier and non-carrier lodging liability", async () => {
    const weather = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568, disruptionReason: "返程受台风和空管影响取消" },
      uploadedDocuments: fullDocuments,
      question: "航司原因和天气原因导致的食宿承担有什么不同？"
    });
    const carrier = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568, disruptionReason: "航司原因机务维护导致取消" },
      uploadedDocuments: fullDocuments,
      question: "航司原因和天气原因导致的食宿承担有什么不同？"
    });
    expect(weather.policyDecisions.find((item) => item.id === "pd-liability")?.explanation).toContain("自理");
    expect(carrier.policyDecisions.find((item) => item.id === "pd-liability")?.explanation).toContain("航司确认");
  });

  it("blocks release when regression or critical human review exists", async () => {
    const result = await runResearch({
      employeeTrip: { fareClass: "C", hotelPriceRmb: 720 },
      uploadedDocuments: ["电子客票行程单.pdf", "航班取消通知截图.png"],
      question: "请核验超标舱位、超标酒店和航班异常材料缺失。"
    });
    expect(result.releasePack.canRelease).toBe(false);
    expect(result.regressionTests.some((test) => test.blockRelease)).toBe(true);
    expect(result.humanReviewQueue.length).toBeGreaterThan(0);
  });

  it("returns different /api/research policy decisions for different payloads", async () => {
    const mResponse = await researchPost(
      new Request("http://localhost/api/research", {
        method: "POST",
        body: JSON.stringify({
          employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
          uploadedDocuments: fullDocuments,
          question: "M 舱和 568 酒店价格核验"
        })
      })
    );
    const cResponse = await researchPost(
      new Request("http://localhost/api/research", {
        method: "POST",
        body: JSON.stringify({
          employeeTrip: { fareClass: "C", hotelPriceRmb: 720 },
          uploadedDocuments: ["电子客票行程单.pdf", "航班取消通知截图.png"],
          question: "C 舱和 720 酒店价格核验"
        })
      })
    );
    const m = await mResponse.json();
    const c = await cResponse.json();
    expect(m.policyDecisions.find((item: { id: string }) => item.id === "pd-cabin").status).toBe("conditional");
    expect(c.policyDecisions.find((item: { id: string }) => item.id === "pd-cabin").status).toBe("rejected");
    expect(m.agentRun.searchQueries.join(" ")).toContain("M 舱和 568");
    expect(c.agentRun.searchQueries.join(" ")).toContain("C 舱和 720");
  });

  it("keeps knowledge chat aligned with current cabin and hotel result", async () => {
    const cResult = await runResearch({
      employeeTrip: { fareClass: "C", hotelPriceRmb: 568 },
      uploadedDocuments: fullDocuments,
      question: "C 舱和 568 酒店价格核验"
    });
    const hotelResult = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 720 },
      uploadedDocuments: fullDocuments,
      question: "M 舱和 720 酒店价格核验"
    });

    const cabinResponse = await knowledgeChatPost(
      new Request("http://localhost/api/knowledge-chat", {
        method: "POST",
        body: JSON.stringify({ question: "当前舱位能报销吗？", result: cResult })
      })
    );
    const hotelResponse = await knowledgeChatPost(
      new Request("http://localhost/api/knowledge-chat", {
        method: "POST",
        body: JSON.stringify({ question: "当前酒店是否超标？", result: hotelResult })
      })
    );
    const cabinAnswer = await cabinResponse.json();
    const hotelAnswer = await hotelResponse.json();

    expect(cabinAnswer.answer.answer).toContain("C 舱");
    expect(cabinAnswer.answer.answer).toMatch(/公务舱|不符合|升级审批|驳回/);
    expect(cabinAnswer.answer.answer).not.toContain("M 舱被解析为经济舱");
    expect(hotelAnswer.answer.answer).toContain("720");
    expect(hotelAnswer.answer.answer).toContain("超过");
    expect(hotelAnswer.answer.answer).not.toContain("568 元未超过");
  });

  it("stops reporting the same disruption documents as missing after upload completion", async () => {
    const incomplete = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
      uploadedDocuments: ["电子客票行程单.pdf", "航班取消通知截图.png"],
      question: "台风航班取消需要哪些材料？"
    });
    const complete = await runResearch({
      employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
      uploadedDocuments: fullDocuments,
      question: "台风航班取消材料已补齐，请复核。"
    });

    expect(incomplete.expenseEvidencePack.required_documents.join(" ")).toContain("需补齐：航班取消/延误证明");
    expect(complete.expenseEvidencePack.required_documents.join(" ")).not.toContain("需补齐：航班取消/延误证明");
    expect(complete.disruptionEmergencyPlan?.status).toBe("ready_for_review");
    expect(complete.agentRun?.uploadedDocuments).toHaveLength(fullDocuments.length);
  });
});
