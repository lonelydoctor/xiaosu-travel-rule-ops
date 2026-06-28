const rawDemoUrl = process.env.DEMO_URL || process.argv[2];

function fail(message, details) {
  console.error(`live demo check failed: ${message}`);
  if (details) console.error(details);
  process.exit(1);
}

function normalizeBaseUrl(value) {
  if (!value || !value.trim()) {
    fail("missing DEMO_URL. Example: DEMO_URL=https://your-project.vercel.app npm run check-live-demo");
  }
  try {
    const url = new URL(value);
    url.pathname = url.pathname.replace(/\/+$/, "");
    url.search = "";
    url.hash = "";
    return url.toString().replace(/\/+$/, "");
  } catch {
    fail(`invalid DEMO_URL: ${value}`);
  }
}

const baseUrl = normalizeBaseUrl(rawDemoUrl);

async function request(path, init) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {})
    }
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Keep text for error reporting below.
  }
  if (!response.ok) {
    fail(`${path} returned HTTP ${response.status}`, text.slice(0, 500));
  }
  return data ?? text;
}

function assertLive(name, data) {
  if (!data || typeof data !== "object") fail(`${name} returned an invalid payload`);
  if (data.mode !== "live") {
    fail(`${name} is not using live mode`, JSON.stringify({ mode: data.mode, fallbackActive: data.fallbackActive, fallbackReason: data.fallbackReason }, null, 2));
  }
  if (data.fallbackActive) {
    fail(`${name} fell back to mock data`, JSON.stringify({ fallbackReason: data.fallbackReason }, null, 2));
  }
  console.log(`${name}: live`);
}

async function assertPage() {
  const response = await fetch(`${baseUrl}/verify`);
  if (!response.ok) fail(`/verify returned HTTP ${response.status}`);
  const html = await response.text();
  if (!html.includes("智行天下商旅智能体")) fail("/verify did not render the expected demo page");
  console.log("/verify: reachable");
}

async function main() {
  console.log(`Checking live demo: ${baseUrl}`);
  await assertPage();

  const researchPayload = {
    employeeTrip: { fareClass: "C", hotelPriceRmb: 720 },
    question: "线上真实 API 验收：请核验 C 舱和 720 元酒店是否符合政策，并检索外部证据。",
    uploadedDocuments: ["电子客票行程单.pdf", "航班取消通知截图.png", "南航台风特殊退改公告.pdf"],
    runMode: "live"
  };
  const research = await request("/api/research", {
    method: "POST",
    body: JSON.stringify(researchPayload)
  });
  assertLive("/api/research", research);
  if (!Array.isArray(research.evidenceCards) || research.evidenceCards.length === 0) {
    fail("/api/research did not return evidence cards");
  }
  if (!Array.isArray(research.ruleAtoms) || research.ruleAtoms.length === 0) {
    fail("/api/research did not return rule atoms");
  }

  const invoice = await request("/api/invoice-check", {
    method: "POST",
    body: JSON.stringify({
      employeeTrip: { fareClass: "C", hotelPriceRmb: 720 },
      uploadedDocuments: ["电子客票行程单.pdf", "万豪万枫住宿发票.pdf", "航班取消通知截图.png"],
      claimId: "LIVE-DEMO-CHECK"
    })
  });
  assertLive("/api/invoice-check", invoice);

  const chat = await request("/api/knowledge-chat", {
    method: "POST",
    body: JSON.stringify({
      question: "当前 C 舱和 720 元酒店是否可以报销？请基于已有规则和证据回答。",
      result: research
    })
  });
  assertLive("/api/knowledge-chat", chat);

  console.log("Live demo checks passed.");
}

main().catch((error) => {
  fail(error instanceof Error ? error.message : String(error));
});
