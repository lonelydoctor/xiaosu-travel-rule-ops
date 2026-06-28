import { spawn } from "node:child_process";

const port = 3057;
const base = `http://127.0.0.1:${port}`;
const pages = [
  "/",
  "/verify",
  "/employee/handbook",
  "/employee/knowledge",
  "/employee/expense-pack",
  "/admin/verify",
  "/admin/knowledge",
  "/admin/watchlist",
  "/admin/rules",
  "/admin/impact",
  "/admin/release",
  "/demo",
  "/knowledge",
  "/watchlist",
  "/run",
  "/rules",
  "/impact",
  "/evidence",
  "/policy-decision",
  "/expense-pack",
  "/tests",
  "/release"
];
const assessmentApis = [
  "/api/research",
  "/api/rule-extract",
  "/api/decision",
  "/api/generate-pack"
];
const extensionApis = [
  "/api/invoice-check",
  "/api/knowledge-ingest",
  "/api/knowledge-chat",
  "/api/im/webhook",
  "/api/oa/context",
  "/api/knowledge-refresh",
  "/api/knowledge-validate",
  "/api/agent-regression-eval",
  "/api/knowledge-publish"
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer() {
  for (let index = 0; index < 60; index += 1) {
    try {
      const response = await fetch(`${base}/verify`);
      if (response.ok) return;
    } catch {
      await sleep(1000);
    }
  }
  throw new Error("Next dev server did not become ready");
}

async function fetchWithRetry(path, init, attempts = 3) {
  let lastError;
  for (let index = 0; index < attempts; index += 1) {
    try {
      return await fetch(`${base}${path}`, init);
    } catch (error) {
      lastError = error;
      await sleep(600);
    }
  }
  throw new Error(`${path} request failed after retries: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
}

async function assertPage(path, required = []) {
  const response = await fetchWithRetry(path);
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  const text = await response.text();
  for (const token of required) {
    if (!text.includes(token)) throw new Error(`${path} missing ${token}`);
  }
}

async function assertApi(path) {
  const response = await fetchWithRetry(path, { method: "POST", body: "{}" });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  const data = await response.json();
  for (const key of ["mode", "fallbackActive", "employeeTrip", "evidenceCards", "ruleAtoms", "roi", "releasePack"]) {
    if (!(key in data)) throw new Error(`${path} missing ${key}`);
  }
}

async function assertExtensionApi(path) {
  const response = await fetchWithRetry(path, { method: "POST", body: "{}" });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  const data = await response.json();
  for (const key of ["mode", "fallbackActive", "fallbackReason"]) {
    if (!(key in data)) throw new Error(`${path} missing ${key}`);
  }
  if (!("result" in data) && !("context" in data) && !("answer" in data)) throw new Error(`${path} missing result/context/answer`);
}

async function postResearch(payload) {
  const response = await fetchWithRetry("/api/research", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw new Error(`/api/research returned ${response.status}`);
  return response.json();
}

async function postKnowledgeChat(question, result) {
  const response = await fetchWithRetry("/api/knowledge-chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question, result })
  });
  if (!response.ok) throw new Error(`/api/knowledge-chat returned ${response.status}`);
  return response.json();
}

async function assertResearchChangesWithInput() {
  const fullDocuments = [
    "电子客票行程单.pdf",
    "万豪万枫住宿发票.pdf",
    "航班取消通知截图.png",
    "航班取消证明.pdf",
    "航司特殊处理公告.pdf",
    "改签记录.pdf",
    "酒店延住订单.pdf",
    "打车发票.pdf",
    "平台不可用证明.pdf",
    "同日比价截图.png",
    "超标住宿审批记录.pdf",
    "海外 hotel receipt.pdf",
    "信用卡账单.pdf"
  ];
  const basePayload = {
    employeeTrip: { fareClass: "M", hotelPriceRmb: 568 },
    question: "当前舱位和酒店能否报销？",
    uploadedDocuments: ["电子客票行程单.pdf", "万豪万枫住宿发票.pdf", "航班取消通知截图.png"],
    runMode: "mock"
  };
  const economy = await postResearch(basePayload);
  const business = await postResearch({ ...basePayload, employeeTrip: { fareClass: "C", hotelPriceRmb: 568 } });
  const first = await postResearch({ ...basePayload, employeeTrip: { fareClass: "F", hotelPriceRmb: 568 } });
  const overCapHotel = await postResearch({ ...basePayload, employeeTrip: { fareClass: "M", hotelPriceRmb: 720 } });
  const completeMaterials = await postResearch({
    ...basePayload,
    uploadedDocuments: fullDocuments,
    question: "航班异常材料已补齐，请复核。"
  });

  const economyCabin = economy.policyDecisions.find((item) => item.id === "pd-cabin")?.status;
  const businessCabin = business.policyDecisions.find((item) => item.id === "pd-cabin")?.status;
  const firstCabin = first.policyDecisions.find((item) => item.id === "pd-cabin")?.status;
  const normalHotel = economy.policyDecisions.find((item) => item.id === "pd-hotel")?.status;
  const expensiveHotel = overCapHotel.policyDecisions.find((item) => item.id === "pd-hotel")?.status;

  if (economyCabin === businessCabin) throw new Error("Cabin decision did not change between M and C fare class");
  if (economyCabin === firstCabin) throw new Error("Cabin decision did not change between M and F fare class");
  if (normalHotel === expensiveHotel) throw new Error("Hotel decision did not change between 568 and 720 RMB");
  if (completeMaterials.disruptionEmergencyPlan?.status !== "ready_for_review") {
    throw new Error("Disruption material status did not improve after upload completion");
  }
  if (completeMaterials.agentRun?.uploadedDocuments?.length !== fullDocuments.length) {
    throw new Error("Agent run did not record the full uploaded document set");
  }
  const cabinChat = await postKnowledgeChat("当前舱位能报销吗？", business);
  const hotelChat = await postKnowledgeChat("当前酒店是否超标？", overCapHotel);
  if (!cabinChat.answer?.answer?.includes("C 舱")) throw new Error("Knowledge chat did not answer with current C cabin");
  if (cabinChat.answer?.answer?.includes("M 舱被解析为经济舱")) throw new Error("Knowledge chat leaked stale M cabin answer");
  if (!hotelChat.answer?.answer?.includes("720")) throw new Error("Knowledge chat did not answer with current 720 hotel price");
  if (hotelChat.answer?.answer?.includes("568 元未超过")) throw new Error("Knowledge chat leaked stale 568 hotel answer");
  if (!Array.isArray(economy.travelReminders)) throw new Error("/api/research missing travelReminders");
  if (!economy.airportRisk) throw new Error("/api/research missing airportRisk");
}

async function main() {
  const child = spawn("npm", ["run", "dev", "--", "-p", String(port)], {
    stdio: "ignore",
    env: { ...process.env, NEXT_PUBLIC_DEMO_MODE: "true" }
  });

  try {
    await waitForServer();
    for (const page of pages) {
      await assertPage(page);
    }
    await assertPage("/", [
      "智行天下商旅智能体",
      "进入员工差旅自助",
      "进入管理员后台",
      "选择使用入口",
      "企业商旅规则运营层"
    ]);
    await assertPage("/knowledge", [
      "企业规则知识库",
      "询问规则助手",
      "负责人确认建议",
      "规则处理看板"
    ]);
    await assertPage("/verify", [
      "员工差旅自助服务",
      "差旅报销助手",
      "上传行程和票据后，系统会告诉你能不能报",
      "行程与报销单",
      "询问规则助手",
      "报销单草稿",
      "提交并获取核验答复",
      "加载经济舱样例",
      "万豪万枫",
      "待办提醒"
    ]);
    await assertPage("/admin/verify", [
      "管理员后台",
      "差旅规则管理后台",
      "维护制度、检查外部规则、审核异常单",
      "待审核服务单",
      "外部事实核查与审核流程",
      "接收员工服务单",
      "核查外部事实",
      "知识库更新",
      "规则变更收件箱",
      "费用行规则矩阵",
      "发布状态",
      "客服问答测试"
    ]);
    await assertPage("/employee/knowledge", [
      "员工差旅自助服务",
      "正在读取当前服务单"
    ]);
    await assertPage("/employee/handbook", [
      "员工差旅自助服务",
      "员工商旅出行手册",
      "职级与出行标准",
      "城市住宿差标"
    ]);
    await assertPage("/employee/expense-pack", [
      "员工差旅自助服务",
      "正在读取当前材料清单"
    ]);
    await assertPage("/admin/knowledge", [
      "差旅规则管理后台",
      "企业规则知识库",
      "规则处理看板"
    ]);
    await assertPage("/admin/watchlist", [
      "差旅规则管理后台",
      "12 类商旅规则覆盖与监控"
    ]);
    for (const api of assessmentApis) {
      await assertApi(api);
    }
    await assertResearchChangesWithInput();
    for (const api of extensionApis) {
      await assertExtensionApi(api);
    }
  } finally {
    child.kill("SIGTERM");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
