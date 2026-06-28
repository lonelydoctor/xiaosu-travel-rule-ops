import type { AssessmentResult, RiskLevel } from "@/lib/types";

export type AssistantAnswer = {
  title: string;
  answer: string;
  ruleIds: string[];
  evidenceIds: string[];
  reviewerRole: string;
  risk: RiskLevel;
  nextSteps: string[];
  confidence: number;
};

function decisionById(result: AssessmentResult, id: string) {
  return result.policyDecisions.find((decision) => decision.id === id);
}

function missingDocuments(result: AssessmentResult) {
  return result.expenseEvidencePack.required_documents
    .filter((document) => document.startsWith("需补齐"))
    .map((document) => document.replace(/^需补齐：?/, ""));
}

function releaseBlockedReason(result: AssessmentResult) {
  const blockedPatches = result.knowledgePatches.filter((patch) => patch.releaseBlocked);
  const blockedTests = result.regressionTests.filter((test) => test.blockRelease);
  if (!blockedPatches.length && !blockedTests.length && result.releasePack.canRelease) return "当前更新可进入发布前确认。";
  return `当前有 ${blockedPatches.length} 条知识库更新和 ${blockedTests.length} 条客服测试需要先处理，暂不进入正式发布。`;
}

export function buildKnowledgeAssistantAnswer(question: string, result: AssessmentResult): AssistantAnswer {
  const normalized = question.toLowerCase();
  const cabinDecision = decisionById(result, "pd-cabin");
  const hotelDecision = decisionById(result, "pd-hotel");
  const disruptionDecision = decisionById(result, "pd-disruption");
  const feeDecision = decisionById(result, "pd-fee");
  const airportDecision = decisionById(result, "pd-airport");
  const liabilityDecision = decisionById(result, "pd-liability");
  const hotelExceptionDecision = decisionById(result, "pd-hotel-exception");
  const contractedHotelDecision = decisionById(result, "pd-contracted-hotel");
  const offPlatformDecision = decisionById(result, "pd-off-platform");
  const internationalDecision = decisionById(result, "pd-international");
  const missingDocs = missingDocuments(result);

  if (normalized.includes("燃油") || normalized.includes("附加费") || normalized.includes("机建") || normalized.includes("税费")) {
    return {
      title: "燃油附加费说明",
      answer: feeDecision?.explanation ?? "燃油附加费需按出票税费明细或航司报价接口说明，不能静态写死金额。",
      ruleIds: feeDecision?.matchedRuleAtomIds ?? ["ra-fee-001"],
      evidenceIds: feeDecision?.evidenceCardIds ?? ["ev-fee-001"],
      reviewerRole: feeDecision?.reviewerRole ?? "财务审核",
      risk: feeDecision?.riskLevel ?? "medium",
      nextSteps: feeDecision?.requiredActions ?? ["读取税费明细", "必要时调用报价接口", "单列费用说明"],
      confidence: 0.82
    };
  }

  if (normalized.includes("航站楼") || normalized.includes("值机") || normalized.includes("柜台") || normalized.includes("误机") || normalized.includes("登机口")) {
    return {
      title: "机场运行与误机责任",
      answer: airportDecision?.explanation ?? "航站楼和值机柜台变化会影响提醒和责任归因，但不能直接判定报销。",
      ruleIds: airportDecision?.matchedRuleAtomIds ?? ["ra-airport-001"],
      evidenceIds: airportDecision?.evidenceCardIds ?? ["ev-airport-001"],
      reviewerRole: airportDecision?.reviewerRole ?? "客服运营",
      risk: airportDecision?.riskLevel ?? "high",
      nextSteps: airportDecision?.requiredActions ?? ["查询实时机场/航司信息", "保留平台提醒日志", "转人工归因"],
      confidence: 0.82
    };
  }

  if (normalized.includes("航司原因") || normalized.includes("天气原因") || normalized.includes("食宿") || normalized.includes("住宿承担") || normalized.includes("承运人")) {
    return {
      title: "食宿承担责任口径",
      answer: liabilityDecision?.explanation ?? "始发地承运人原因和天气/空管等非承运人原因的食宿承担口径不同。",
      ruleIds: liabilityDecision?.matchedRuleAtomIds ?? ["ra-liability-001"],
      evidenceIds: liabilityDecision?.evidenceCardIds ?? ["ev-disruption-001"],
      reviewerRole: liabilityDecision?.reviewerRole ?? "财务审核",
      risk: liabilityDecision?.riskLevel ?? "low",
      nextSteps: liabilityDecision?.requiredActions ?? ["获取航司原因证明", "区分始发/经停/备降", "保留食宿发票"],
      confidence: 0.9
    };
  }

  if (normalized.includes("协议") || normalized.includes("满房") || normalized.includes("平台外") || normalized.includes("散订")) {
    const selectedDecision = offPlatformDecision?.status !== "approved" ? offPlatformDecision : contractedHotelDecision;
    return {
      title: "协议满房与平台外散订",
      answer:
        selectedDecision?.explanation ??
        "协议酒店满房后可进入平台外散订补救合规流程，但必须补充无房、比价、审批、订单、付款、发票和沟通记录。",
      ruleIds: selectedDecision?.matchedRuleAtomIds ?? ["ra-off-platform-001", "ra-contracted-hotel-001"],
      evidenceIds: selectedDecision?.evidenceCardIds ?? ["ev-off-platform-001"],
      reviewerRole: selectedDecision?.reviewerRole ?? "财务审核",
      risk: selectedDecision?.riskLevel ?? "medium",
      nextSteps: selectedDecision?.requiredActions ?? ["补充无房截图", "上传订单和付款凭证", "补审批说明"],
      confidence: 0.78
    };
  }

  if (normalized.includes("国际") || normalized.includes("外币") || normalized.includes("海外") || normalized.includes("汇率") || normalized.includes("receipt") || normalized.includes("invoice")) {
    return {
      title: "国际差旅外币票据",
      answer: internationalDecision?.explanation ?? "外币票据需按企业配置汇率口径处理，并保留海外凭证、付款证明和业务目的。",
      ruleIds: internationalDecision?.matchedRuleAtomIds ?? ["ra-international-001"],
      evidenceIds: internationalDecision?.evidenceCardIds ?? ["ev-international-001"],
      reviewerRole: internationalDecision?.reviewerRole ?? "财务审核",
      risk: internationalDecision?.riskLevel ?? "high",
      nextSteps: internationalDecision?.requiredActions ?? ["确认汇率口径", "上传原币票据和付款证明", "保留业务目的"],
      confidence: 0.86
    };
  }

  if (normalized.includes("改签") && normalized.includes("物理")) {
    return {
      title: "同物理舱位改签核查",
      answer: `${result.cabinMapping.changeRule} 同一物理经济舱内子舱位价差不等同违规升舱，但需要原票、新票、改签记录和票价差额证明。`,
      ruleIds: ["ra-fare-001", ...(cabinDecision?.matchedRuleAtomIds ?? [])],
      evidenceIds: cabinDecision?.evidenceCardIds ?? ["ev-cabin-001"],
      reviewerRole: cabinDecision?.reviewerRole ?? "财务审核",
      risk: cabinDecision?.riskLevel ?? "medium",
      nextSteps: ["核对改签前后物理舱位", "保留改签记录", "核对票价差额和手续费"],
      confidence: 0.82
    };
  }

  if (normalized.includes("舱") || normalized.includes("机票") || normalized.includes("当前舱位")) {
    return {
      title: "当前舱位核查结论",
      answer: cabinDecision
        ? `本次航班 ${result.employeeTrip.flightNo} 使用 ${result.employeeTrip.fareClass} 舱。${cabinDecision.explanation}`
        : "当前服务单缺少舱位判断结果，需要先运行规则核验。",
      ruleIds: cabinDecision?.matchedRuleAtomIds ?? [],
      evidenceIds: cabinDecision?.evidenceCardIds ?? [],
      reviewerRole: cabinDecision?.reviewerRole ?? "财务审核",
      risk: cabinDecision?.riskLevel ?? "unknown",
      nextSteps: cabinDecision?.requiredActions ?? ["补充航班号和舱位字母", "运行规则核验", "由财务确认是否符合政策"],
      confidence: cabinDecision ? 0.86 : 0.6
    };
  }

  if (normalized.includes("万豪") || normalized.includes("万枫") || normalized.includes("酒店") || normalized.includes("中端") || normalized.includes("超标") || normalized.includes("差标")) {
    return {
      title: "当前酒店核查结论",
      answer: hotelDecision
        ? `${result.employeeTrip.hotelName} 本次价格为 ${result.employeeTrip.hotelPriceRmb} 元/晚。${hotelDecision.explanation}`
        : "当前服务单缺少酒店判断结果，需要先运行规则核验。",
      ruleIds: hotelDecision?.matchedRuleAtomIds ?? [],
      evidenceIds: hotelDecision?.evidenceCardIds ?? [],
      reviewerRole: hotelDecision?.reviewerRole ?? "差旅管理员",
      risk: hotelDecision?.riskLevel ?? "unknown",
      nextSteps: hotelDecision?.requiredActions ?? ["补充酒店品牌和价格", "运行规则核验", "由差旅管理员确认城市差标"],
      confidence: hotelDecision ? 0.84 : 0.6
    };
  }

  if (normalized.includes("展会") || normalized.includes("旺季") || normalized.includes("特殊申请")) {
    return {
      title: "酒店超差标特殊申请",
      answer: hotelExceptionDecision?.explanation ?? "展会/旺季导致酒店超差标时，进入特殊申请并补齐价格和库存证据。",
      ruleIds: hotelExceptionDecision?.matchedRuleAtomIds ?? ["ra-hotel-exception-001"],
      evidenceIds: hotelExceptionDecision?.evidenceCardIds ?? [],
      reviewerRole: hotelExceptionDecision?.reviewerRole ?? "差旅管理员",
      risk: hotelExceptionDecision?.riskLevel ?? "high",
      nextSteps: hotelExceptionDecision?.requiredActions ?? ["补充展会日历", "提供同城同档价格样本", "提交审批说明"],
      confidence: 0.78
    };
  }

  if (
    normalized.includes("台风") ||
    normalized.includes("航班") ||
    normalized.includes("取消") ||
    normalized.includes("延误") ||
    normalized.includes("材料")
  ) {
    return {
      title: "航班异常材料核查结论",
      answer: disruptionDecision
        ? `${disruptionDecision.explanation}${missingDocs.length ? ` 当前还缺：${missingDocs.join("、")}。` : " 当前关键材料已齐全。"}`
        : "当前服务单缺少航班异常判断结果，需要先运行规则核验。",
      ruleIds: disruptionDecision?.matchedRuleAtomIds ?? [],
      evidenceIds: disruptionDecision?.evidenceCardIds ?? [],
      reviewerRole: disruptionDecision?.reviewerRole ?? "财务审核",
      risk: disruptionDecision?.riskLevel ?? "unknown",
      nextSteps: disruptionDecision?.requiredActions ?? missingDocs.map((doc) => `补齐${doc}`),
      confidence: disruptionDecision ? 0.89 : 0.6
    };
  }

  if (normalized.includes("发布") || normalized.includes("知识库") || normalized.includes("补丁") || normalized.includes("客服")) {
    const relatedDecision = hotelDecision ?? disruptionDecision ?? cabinDecision;
    return {
      title: "知识库更新状态",
      answer: releaseBlockedReason(result),
      ruleIds: result.knowledgePatches.flatMap((patch) => patch.linkedRuleAtomIds),
      evidenceIds: relatedDecision?.evidenceCardIds ?? result.evidenceCards.slice(0, 2).map((evidence) => evidence.id),
      reviewerRole: "智能客服负责人",
      risk: result.releasePack.canRelease ? "medium" : "critical",
      nextSteps: result.releasePack.canRelease
        ? ["进入发布前确认", "同步客服话术", "保留本次核验记录"]
        : ["先处理需要确认的费用结论", "确认客服话术引用当前证据", "通过测试后再更新知识库"],
      confidence: 0.88
    };
  }

  return {
    title: "需要补充上下文",
    answer:
      "这个问题需要绑定具体行程、城市差标、航司/酒店来源和企业政策后再判断。当前建议进入负责人确认，由行政或财务基于引用依据继续核查。",
    ruleIds: result.ruleAtoms.slice(0, 2).map((rule) => rule.id),
    evidenceIds: result.evidenceCards.slice(0, 2).map((evidence) => evidence.id),
    reviewerRole: "差旅管理员",
    risk: "unknown",
    nextSteps: ["补充具体城市、日期和员工职级", "查看匹配规则条目", "必要时转负责人确认"],
    confidence: 0.72
  };
}
