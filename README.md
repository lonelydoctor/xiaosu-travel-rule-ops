# 智行天下商旅智能体

企业 OA 内嵌的商旅规则与报销材料核验模块：员工和财务在 OA 里提交一张差旅单，系统核对航司、酒店、航变、发票和企业差旅政策，直接给出能不能报、缺什么材料、谁确认、知识库要改哪一句。员工也可以通过企业微信、飞书或钉钉向同一个 Agent 提问，获取摘要和待办，不一定进入平台页面。

提交表单用的一句话场景和技术架构说明见 `docs/SUBMISSION.md`。

携程商旅、分贝通、合思、Concur 主要处理交易、审批、报销和结算流程；本项目处理规则变化后的企业内部同步、举证、知识库更新和智能客服测试。

## 知识库覆盖

本轮知识库已从样例 Demo 升级为来源化结构数据，核心文件在 `data/knowledge`：

- `source_registry.json`：57 个来源，覆盖航司、政府、机场、酒店集团、官方汇率、电子凭证和企业政策模板。
- `coverage_matrix.json`：12 类知识域覆盖状态，状态只使用 `complete`、`partial`、`monitor_only`、`missing`、`needs_live_api`。
- 航司知识：舱位映射、同物理舱位退改、燃油附加费。
- 机场和航变：航站楼/柜台、特殊处理公告、延误取消证明、食宿责任。
- 酒店知识：子品牌等级、展会旺季超标、协议酒店价格/房态异常。
- 报销知识：平台外散订、电子凭证、国际差旅汇率、海外票据和垫付报销。

不能官方确认的内容不会自动通过。国内航司完整 RBD、燃油附加费当前金额、特殊处理公告、机场柜台/登机口、协议房态、汇率口径等都标记为 `needs_live_api` 或 `humanReviewRequired`。

## 规则 Agent 能力闭环

平台亮点不是静态问答，而是“自动发现、自动更新、自动验证、自动阻断发布”：

1. Watchlist 针对 12 类知识域生成监控任务，定位过期公告、缺证据规则和强时效字段。
2. Source quality 检查所有 `sourceIds`，高风险规则缺官方来源时自动要求人工复核。
3. 规则更新后自动生成 `knowledgePatches`，说明客服话术、报销规则和知识库要改哪一句。
4. 自动生成客服 Agent 回归测试集，覆盖误答、漏答、幻觉三类风险。
5. 只要存在阻断测试、critical 复核或来源缺失，发布包会标记为不可发布。

详见：

- `docs/knowledge_research_report.md`
- `docs/knowledge_coverage_matrix.md`
- `docs/employee_travel_handbook.md`
- `docs/source_registry_notes.md`
- `docs/xiaosu_knowledge_automation_plan.md`
- `docs/test_report.md`

## 快速开始

```bash
npm install
npm run dev
npm run build
npm test
npm run smoke-test
```

## GitHub 与线上 Demo 提交

提交 GitHub 或部署线上 Demo 前，先运行：

```bash
npm run pre-submit
```

Vercel 部署并配置真实 API key 后，运行：

```bash
DEMO_URL=https://你的项目.vercel.app npm run check-live-demo
```

首次上传 GitHub、Vercel 真实 API key 配置和 Demo 链接验收步骤见 `docs/GITHUB_SUBMISSION_CHECKLIST.md`。

现场主路径分为两个入口：员工端 `http://localhost:3000/verify`，管理员端 `http://localhost:3000/admin/verify`。首页 `http://localhost:3000` 作为企业中台入口，旧 `/demo` 会跳转到员工端。

## 核心流程

1. OA 模拟接口读取员工、部门、职级、成本中心、费用单、费用行和当前审批人。
2. 行政、财务或员工录入服务单：城市、航司、舱位、酒店价格、核查问题。
3. 上传票据和异常材料：客票、住宿发票、航班取消通知、航延证明、特殊处理公告、改签记录、酒店订单、打车发票。
4. 员工端 `/verify` 展示自然语言问答、行程单识别、票据上传、报销单草稿和异常材料补齐，不展示管理员功能。
5. 管理员端 `/admin/verify` 展示员工手册维护、航司/酒店时效信息检查、异常服务单复核、OA 回写和发布状态，不展示员工报销入口。
6. 企业 IM 对话入口支持企业微信、飞书和钉钉：员工在 IM 里问规则、传材料，系统返回缺件、确认人和摘要卡片。
7. 小宿 Search 生成外部查询：航司舱位规则、酒店品牌定位、航变公告、反证和报销证据。
8. 小宿 Agent API `deep-research` 归纳多源证据，结构化为规则条目；无密钥或接口失败时透明切换备用数据。
9. 规则判断输出报销结论、证据包、知识库更新、来源质量检查、客服测试和发布状态。

## 可变输入

- 舱位 `M`：解析为经济舱，机票结论条件通过。
- 舱位 `C` 或 `F`：解析为公务舱或头等舱，结论变成不通过或需升级审批。
- 酒店价格 `568`：未超过深圳 L3 差标 600 元，酒店结论条件通过。
- 酒店价格 `720`：超过深圳差标，酒店结论进入人工复核或驳回。
- 缺少航延证明、航司特殊处理公告、改签记录、延住订单或打车发票：航班异常证据包要求补件。
- 上传 `2026差旅报销制度.pdf`、`南航台风特殊退改公告.pdf` 或 `酒店集团品牌等级说明.pdf`：知识库更新区会提取规则、影响范围和确认角色。

## 小宿 API 与 fallback

```bash
XIAOSU_SEARCH_ENDPOINT=https://aisearchapi.cloudsway.net/api/search/smart
XIAOSU_SEARCH_API_KEY=
XIAOSU_AGENT_ENDPOINT=https://api.agentsway.dev/v1/agent
XIAOSU_AGENT_API_KEY=
LLM_API_BASE_URL=https://api.openai-next.com
LLM_API_KEY=
LLM_MODEL=gpt-5.4-mini
NEXT_PUBLIC_DEMO_MODE=true
```

`NEXT_PUBLIC_DEMO_MODE=true` 时使用演示数据。`NEXT_PUBLIC_DEMO_MODE=false` 时会尝试 Cloudsway Smart Search 和小宿 Agent API；任一 live 调用失败都会透明切回备用数据，页面会明确显示 fallback 状态，不假装 live。真实密钥只放 `.env.local`，不要写入源码或文档。

当前适配的 live 能力：

- Smart Search：`GET /api/search/smart`，使用 `q/count/enableContent/mainText` 查询网页结果，`Authorization` 直接传 Smart Search API key，不带 Bearer。
- 小宿 Agent API：`POST /v1/agent`，使用 `deep-research` preset、sessionId 和 memory，把多源证据归纳成规则条目。
- 通用 LLM：OpenAI-compatible Chat Completions API，默认模型 `gpt-5.4-mini`；用于票据核验增强、PDF/制度入库预览、客服回归答案生成和知识库问答。失败时同样进入业务兜底。

## API

- `POST /api/research`
- `POST /api/rule-extract`
- `POST /api/decision`
- `POST /api/generate-pack`
- `POST /api/oa/context`
- `POST /api/invoice-check`
- `POST /api/knowledge-ingest`
- `POST /api/knowledge-chat`
- `POST /api/im/webhook`
- `POST /api/knowledge-refresh`
- `POST /api/agent-regression-eval`

`/api/research` 支持动态 payload：

```json
{
  "employeeTrip": { "fareClass": "C", "hotelPriceRmb": 720 },
  "question": "请核验 C 舱和 720 元酒店是否符合政策",
  "uploadedDocuments": ["电子客票行程单.pdf", "航班取消通知截图.png"],
  "runMode": "mock"
}
```

核心核验 API 返回统一 `AssessmentResult`，包含 `agentRun`、证据资料、规则条目、判断结果、证据包、知识库更新、客服测试、ROI 和发布状态。OA 仍是企业系统模拟；票据核验、PDF 入库、客服回归和知识库问答在 live 模式下优先使用 GPT 5.4 mini 生成结构化结果，失败时回退到现有业务兜底。

新增辅助商旅能力也会随 `/api/research` 返回：`travelReminders`、`airportRisk`、`disruptionEmergencyPlan`、`hotelAlternatives`、`offPlatformRemediation`、`fxConversions`、`voucherVerification`。这些字段由当前服务单、用户问题、上传材料和知识库共同驱动，不是固定静态文案。

## 企业 IM 对话入口

当前提供沙箱级 IM 回调能力，覆盖：

- 企业微信：员工私聊机器人、财务审批群、差旅公告群。
- 飞书：机器人会话、审批卡片、知识库快捷入口。
- 钉钉：机器人、宜搭/OA 审批单、财务群。

`POST /api/im/webhook` 接收 `channel`、`sender`、`text`、`attachments` 和可选 `result`，会复用当前规则核验结果和知识库问答，返回可发回 IM 的摘要、机票/酒店/异常材料卡片、引用规则、引用证据和确认人。真实接入时需要替换为企业应用事件订阅、签名校验、消息加解密、员工身份映射和附件安全存储；当前不会真实连接外部 IM 平台。
