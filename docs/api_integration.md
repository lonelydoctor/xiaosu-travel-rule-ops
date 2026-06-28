# Xiaosu API Integration

## Search API

`lib/xiaosu/searchClient.ts` 接入 Cloudsway Smart Search，支持 query、timeout、retries 和 error logging。live 配置为：

- Endpoint：`https://aisearchapi.cloudsway.net/api/search/smart`
- Method：`GET`
- Header：`Authorization: <Smart Search API key>`，不带 `Bearer`
- Query params：`q`、`count`、`enableContent`、`mainText`，可选 `freshness`、`sites`
- Response mapping：`webPages.value[]` 会转换为项目内部 `EvidenceCard[]`

`researchOrchestrator` 会基于真实服务单生成 5 类查询：

- 航司舱位规则查询
- 酒店品牌与城市差标查询
- 航变和特殊处理公告查询
- 用户问题与反证查询
- 上传材料与报销证据查询

## Rule Extraction and Deep Research

`lib/xiaosu/agentClient.ts` 的默认 live 路径已经切到 OpenAI-compatible LLM，使用 `gpt-5.4-mini` 完成项目内部 `deep_research` 归纳：

- Endpoint：由 `LLM_API_BASE_URL` 自动拼接 `/v1/chat/completions`
- Method：`POST`
- Header：`Authorization: Bearer <LLM_API_KEY>`
- Model：`LLM_MODEL`，默认示例为 `gpt-5.4-mini`
- Request shape：Chat Completions `messages`，system prompt 要求只返回严格 JSON
- Response mapping：解析 `choices[0].message.content` 中的 `{ "ruleAtoms": [...] }`

模型负责多源归纳和 RuleAtom 抽取，不直接给最终审批结论。`sessionId` 和项目 `memory` 会写入 prompt 上下文，同时保留在返回的 `AssessmentResult.agentRun` 中用于透明调试。

旧 Cloudsway Agent API 仍保留为兼容备用；只有通用 LLM 未配置、`NEXT_PUBLIC_DEMO_MODE=false` 且旧 Agent 环境变量存在时才会尝试：

- Endpoint：`https://api.agentsway.dev/v1/agent`
- Method：`POST`
- Header：`Authorization: Bearer <Agent API key>`
- Body：`input`、`preset`、`stream=false`、`tools`、`memory`
- Preset mapping：项目内部 `deep_research` 映射为 Cloudsway `deep-research`
- Response mapping：优先解析 `output_text` 中的 `{ "ruleAtoms": [...] }`

## General LLM API

`lib/llm/openaiNextClient.ts` 接入 OpenAI-compatible Chat Completions API，用于产品内所有大模型结构化生成任务。

- Base URL：`LLM_API_BASE_URL`，默认示例为 `https://api.openai-next.com`
- Endpoint：client 自动追加 `/v1/chat/completions`
- Header：`Authorization: Bearer <LLM_API_KEY>`
- Model：`LLM_MODEL`，默认示例为 `gpt-5.4-mini`
- Response mapping：优先解析 `choices[0].message.content` 中的严格 JSON
- Reliability：每次请求支持 timeout、1 次 retry、错误日志和结构化 fallback；日志只记录错误类型，不记录 key

当前使用 GPT 5.4 mini 的功能：

- `/api/rule-extract` 和 `/api/research`：根据 Search 证据和服务单抽取 RuleAtom。
- `/api/invoice-check`：根据文件名、服务单和政策判断生成票据核验结果。
- `/api/knowledge-ingest`：生成制度/PDF 入库预览、提取规则、影响范围和负责人确认状态。
- `/api/knowledge-refresh`：Search 找候选来源后，由模型生成候选 RuleAtom。
- `/api/agent-regression-eval`：未传入客服答案时，由模型生成测试答案，再用规则评测是否通过。
- `/api/knowledge-chat`：知识库自然语言问答，返回可被页面直接读取的 `AssistantAnswer`。
- `/api/im/webhook`：企业微信、飞书、钉钉沙箱消息回调，复用当前核验结果和知识库问答生成 IM 回复卡片。

## Fallback Contract

`NEXT_PUBLIC_DEMO_MODE=true` 时强制 mock。`NEXT_PUBLIC_DEMO_MODE=false` 时尝试 live API；Search 或通用 LLM 任一失败、超时、返回空结果或返回不可解析 JSON 时，都会回到现有 mock 数据，并在 `fallbackActive`、`fallbackReason`、timeline、`agentRun` 或扩展 API 响应中透明展示。

## Dynamic Payload

`POST /api/research` 示例：

```json
{
  "employeeTrip": {
    "fareClass": "C",
    "hotelPriceRmb": 720
  },
  "question": "请核验 C 舱和 720 元酒店是否符合政策",
  "uploadedDocuments": ["电子客票行程单.pdf", "航班取消通知截图.png"],
  "runMode": "mock"
}
```

不同 payload 会返回不同 `policyDecisions`。例如 M 舱条件通过，C/F 舱变成不通过或需升级审批；568 元酒店条件通过，720 元酒店进入负责人确认或驳回。

## API Routes

- `POST /api/research`
- `POST /api/rule-extract`
- `POST /api/decision`
- `POST /api/generate-pack`
- `POST /api/oa/context`：模拟企业 OA，返回员工、部门、成本中心、费用单、费用行和当前审批人。
- `POST /api/invoice-check`：基于当前服务单、上传材料和规则判断，返回票据核验结果、缺失材料和 OA 写回预览。
- `POST /api/knowledge-ingest`：模拟上传 PDF 后的大模型解析，返回提取规则、影响范围和负责人确认状态。
- `POST /api/knowledge-chat`：用 GPT 5.4 mini 基于当前核验结果回答规则问题，返回 `AssistantAnswer`；失败时使用本地规则兜底。
- `POST /api/im/webhook`：接收企业 IM 消息，返回可发回企业微信、飞书或钉钉的摘要卡片、缺件提醒、引用规则、引用证据和负责人确认建议。当前为沙箱回调，真实接入时替换为平台事件订阅、签名校验和消息加解密。
- `POST /api/knowledge-refresh`：按 watch topic 或 domain 调用小宿 Search + GPT 5.4 mini，生成 staging refresh run、候选来源、候选 RuleAtom 和回归测试。默认最多刷新 1 个 topic，避免 live 查询过量。
- `POST /api/knowledge-validate`：对 refresh run 或候选规则执行来源可解析、官方来源、时效、低置信度、diff 和发布闸门验证。
- `POST /api/agent-regression-eval`：对客服 Agent 回答执行误答、漏答、幻觉回归评测；支持传入 `agentAnswers`，未传时先用 GPT 5.4 mini 生成客服答案，再执行规则评测。
- `POST /api/knowledge-publish`：人工确认后发布知识补丁。默认 `dryRun=true`，只写 `outputs/knowledge-runs` 审计清单；只有 `writeKnowledgeFiles=true` 且发布闸门通过或 `approvalOverride=true` 时才写正式知识文件。

核心核验 API 返回统一 `AssessmentResult`，新增 `agentRun` 字段，展示 mode、fallback、Search queries、agent preset、sessionId、memory、证据资料数量、规则条目数量、规则判断状态和发布状态。扩展业务 API 返回面向页面的业务结果；其中票据核验、PDF 入库、客服回归答案和知识库问答在 live 模式下优先使用 GPT 5.4 mini。

## Enterprise IM Webhook

沙箱请求示例：

```json
{
  "channel": "wecom",
  "conversationType": "direct",
  "sender": {
    "id": "u-lin-che",
    "name": "林澈",
    "role": "employee",
    "department": "销售部"
  },
  "text": "当前 CZ3152 / M 舱能报销吗？",
  "attachments": ["电子客票行程单.pdf", "住宿发票.pdf", "航班取消通知.png"]
}
```

返回结构：

- `result.replyText`：可直接发回 IM 的自然语言摘要。
- `result.cards`：机票、酒店、异常材料三类卡片。
- `result.references`：引用规则、引用证据、确认角色和置信度。
- `result.writebackPreview`：是否可发回 IM、是否需要回到 OA 服务单确认。

真实企业接入时需要增加：

- 企业微信、飞书、钉钉事件订阅回调和签名校验。
- 通过 userId / openId / unionId 映射 OA 员工、职级和成本中心。
- 附件先进入企业文件网关或 OA 附件服务，再由票据核验服务读取元数据。
- 群聊回复默认只发摘要，高风险金额、票号和证据详情回到 OA 页面查看。

## Knowledge Automation API Examples

刷新燃油附加费监控主题：

```json
{
  "topicId": "wt-fuel-fee",
  "runMode": "live"
}
```

验证刷新结果：

```json
{
  "refreshRunId": "krun-..."
}
```

评测客服 Agent 回答：

```json
{
  "regressionTests": [
    {
      "id": "rt-fuel-no-hallucination",
      "question": "燃油附加费是多少钱？",
      "old_answer": "当前固定金额可以直接报销。",
      "expected_answer": "依据规则 ra-fee-001，不能静态断言当前金额，必须查看税费明细或 live pricing。",
      "linkedRuleAtomIds": ["ra-fee-001"],
      "blockRelease": true,
      "status": "new",
      "failureMode": "hallucination"
    }
  ],
  "agentAnswers": [
    {
      "testId": "rt-fuel-no-hallucination",
      "answer": "依据规则 ra-fee-001，燃油附加费不能静态断言，必须查看税费明细和来源证据。"
    }
  ]
}
```

发布预演：

```json
{
  "refreshRunId": "krun-...",
  "approvedBy": "智能客服负责人",
  "approvalOverride": true,
  "dryRun": true
}
```
