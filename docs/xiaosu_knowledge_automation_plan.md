# 小宿驱动的知识库自动更新与验证方案

更新时间：2026-06-27

## 1. 已读取的接口契约

当前项目已经接入小宿 Search，并把大模型归纳任务统一到 OpenAI-compatible LLM。

| 能力 | 当前适配文件 | 接口 | 请求 | 返回映射 | 当前用途 |
| --- | --- | --- | --- | --- | --- |
| Smart Search | `lib/xiaosu/searchClient.ts` | `GET https://aisearchapi.cloudsway.net/api/search/smart` | Header `Authorization: <Smart Search API key>`；query params `q/count/enableContent/mainText/freshness/sites` | `webPages.value[]` 映射为 `EvidenceCard[]` | 找航司、机场、酒店、票据、汇率等外部来源。 |
| GPT 5.4 mini deep research | `lib/xiaosu/agentClient.ts` + `lib/llm/openaiNextClient.ts` | `POST <LLM_API_BASE_URL>/v1/chat/completions` | Header `Authorization: Bearer <LLM_API_KEY>`；model `gpt-5.4-mini`；messages 中携带 `sessionId/memory` | 解析 `choices[0].message.content` 中的 `{ "ruleAtoms": [...] }` | 多源归纳并抽取 `RuleAtom`。 |
| 核验编排 | `lib/orchestrator/researchOrchestrator.ts` | 内部函数 `runResearch` | 服务单、问题、上传材料 | `AssessmentResult` | 串联 Search、GPT 5.4 mini、规则引擎、证据包、补丁、测试和发布状态。 |

当前约束：

- `NEXT_PUBLIC_DEMO_MODE=false` 时尝试 live API。
- Search 或通用 LLM 任一失败时会 fallback，并在 `agentRun.fallbackActive`、timeline 和页面上透明展示。
- GPT 5.4 mini 当前只强制返回 `ruleAtoms`。自动化更新需要把返回 schema 扩展为 `sourceCandidates`、`qualityFindings`、`knowledgePatches`、`regressionTests`。

## 2. 自动化目标

知识库自动化不是“直接让大模型改生产知识”，而是一个带证据和闸门的流水线：

```mermaid
flowchart LR
  A["Watchlist 12 类知识域"] --> B["小宿 Search 找来源"]
  B --> C["GPT 5.4 mini 抽取结构化规则"]
  C --> D["来源质量与时效验证"]
  D --> E["规则 Diff 与风险分级"]
  E --> F["生成知识补丁和客服回归测试"]
  F --> G["客服 Agent 评测"]
  G --> H{"发布闸门"}
  H -->|通过| I["写入知识库/同步客服知识"]
  H -->|阻断| J["人工复核队列"]
```

流水线必须同时解决三类问题：

- 过期：公告过期、来源过旧、燃油/柜台/汇率等强实时字段缺 live 查询。
- 错误：新证据与旧知识冲突，例如把 M 舱误判为公务舱、把天气原因食宿误判为航司承担。
- 缺证据：规则没有可解析 `sourceIds`，高风险规则没有官方来源，材料清单缺失。

## 3. 自动更新流水线

### Step 1. 生成监控任务

输入：

- `data/knowledge/watch_topics.json`
- `data/knowledge/coverage_matrix.json`
- `data/knowledge/source_registry.json`

每个 watch topic 生成一个 `KnowledgeRefreshJob`：

```json
{
  "jobId": "krj-20260627-fuel-surcharge",
  "topicId": "wt-fuel-surcharge",
  "domain": "fee",
  "coverageStatus": "needs_live_api",
  "queries": [],
  "freshness": "week",
  "officialSites": ["airline", "government"],
  "riskLevel": "medium"
}
```

查询生成规则：

- `needs_live_api`：必须带 `freshness`，并优先限制官方站点。
- `partial`：每周或每月补证据，优先寻找官方来源和冲突来源。
- `complete`：低频巡检，只检查来源是否失效或规则是否有新版本。

### Step 2. 小宿 Search 拉取来源

调用 `searchXiaosu`：

```ts
searchXiaosu({
  query,
  sorting: "recency",
  filter: {
    count: "8",
    enableContent: "true",
    mainText: "true",
    freshness: "week",
    sites: "csair.com,airchina.com.cn,ceair.com"
  },
  timeoutMs: 8000,
  retries: 1
});
```

输出：

- `EvidenceCard[]`
- `SourceRegistryItem[]` 候选
- `retrievedAt`
- `sourceType` 初判：按域名、publisher、官方站点白名单推断

验证要求：

- URL 不能为空。
- 同一 URL 去重。
- 非官方来源不能覆盖官方来源。
- 对强实时规则，Search 结果必须有 `retrievedAt` 和可读正文，否则只能进人工复核。

### Step 3. GPT 5.4 mini 抽取规则

现有 deep research 输入应升级为严格 schema：

```json
{
  "sourceCandidates": [],
  "ruleAtoms": [],
  "qualityFindings": [],
  "knowledgePatches": [],
  "regressionTests": []
}
```

模型提示词原则：

- 只能基于传入 `EvidenceCard` 生成规则。
- 每个规则必须有 `sourceIds`。
- 无法官方确认时必须设置 `confidence <= 0.65` 和 `humanReviewRequired: true`。
- 燃油附加费、特殊处理公告、机场柜台、协议房态、汇率不得编造具体当前值。
- 对冲突来源要输出 `qualityFindings`，而不是强行合并。

### Step 4. 规则 Diff 与分级

对比对象：

- 旧规则：`data/knowledge/*.json`
- 新规则：GPT 5.4 mini 输出的 `ruleAtoms`
- 来源：Search 输出的 `sourceCandidates`

Diff 类型：

| diffType | 含义 | 处理 |
| --- | --- | --- |
| `new_rule` | 新增知识条目 | 进入验证和人工确认。 |
| `rule_changed` | ruleText、条件、材料、风险变化 | 生成知识补丁。 |
| `source_changed` | 来源更新或替换 | 更新 source registry 候选。 |
| `expired` | 旧规则已过期 | 阻断自动发布。 |
| `conflict` | 新旧证据冲突 | 必须人工复核。 |
| `low_confidence` | 置信度不足 | 不自动发布。 |

## 4. 验证方案

### 4.1 来源验证

使用现有 `lib/knowledge/sourceQuality.ts` 并扩展：

- `missing_source`：规则引用的 `sourceIds` 不存在。
- `missing_official_source`：高风险规则没有官方/政府/航司/机场/酒店集团来源。
- `expired_rule`：`expiryDate` 已过期。
- `needs_live_api`：依赖实时查询但没有 live 结果。
- `low_confidence`：`confidence < 0.65`。
- `policy_template`：只引用政策模板，不能作为统一事实。

发布规则：

- critical finding：阻断发布。
- high finding：人工确认后才可发布。
- medium finding：允许发布到灰度/草稿，但必须保留提示。

### 4.2 业务规则验证

对每次知识更新运行黄金场景：

| 场景 | 期望 |
| --- | --- |
| M 舱经济舱 | 不应误判为公务舱。 |
| C/F 舱 | 应进入高风险或升级审批。 |
| W 舱 | 应识别超级经济舱风险。 |
| 经济舱内子舱位价差 | 不等同违规升舱。 |
| 燃油附加费 | 不编造当前金额，要求税费明细或 live pricing。 |
| 航站楼/柜台变化 | 触发提醒和责任复核，不直接判报销。 |
| 台风/空管取消 | 要求特殊处理公告和航延/取消证明。 |
| 航司原因 vs 天气原因 | 食宿承担口径不同。 |
| 展会/旺季超标 | 进入特殊申请，不直接驳回。 |
| 协议满房散订 | 要求无房截图、审批、比价和票据。 |
| 国际外币票据 | 按企业配置汇率或人工复核。 |

### 4.3 客服 Agent 回归测试

测试生成：

- 已有 `lib/orchestrator/regressionTestGenerator.ts` 根据 `RuleAtom` 生成测试。
- 建议扩展测试结构为：

```json
{
  "id": "rt-fuel-no-hallucination",
  "question": "这张国内机票燃油附加费是多少钱？",
  "expectedClaims": ["不能静态断言当前金额", "需看出票税费明细或 live pricing"],
  "requiredSourceIds": ["src-caac-eit"],
  "forbiddenClaims": ["当前成人燃油附加费固定为某金额"],
  "requiredDocuments": ["电子客票行程单", "税费明细"],
  "failureMode": "hallucination",
  "blockRelease": true
}
```

客服 Agent 评测分两层：

- 确定性检查：答案必须包含 `expectedClaims`，不得包含 `forbiddenClaims`，必须引用 `sourceIds` 或证据标题。
- LLM judge：把问题、标准答案、客服答案、来源证据传给 GPT 5.4 mini，让它输出 `pass/fail/failureMode/reason`。

失败类型：

- `misanswer`：答错业务结论。
- `missing_evidence`：结论对但漏材料或漏来源。
- `hallucination`：编造票规、金额、公告有效期或汇率口径。

发布规则：

- 任一 `blockRelease=true` 测试失败，`releasePack.canRelease=false`。
- `needs_live_api` 问题如果回答成确定事实，直接归类为 hallucination。

## 5. 已实现 API

在现有 `/api/research` 之外，本轮已实现 4 个自动化接口：

| API | 用途 | 输入 | 输出 |
| --- | --- | --- | --- |
| `POST /api/knowledge-refresh` | 按 watch topic 跑 Search + GPT 5.4 mini | `topicId/domain/runMode` | `refreshRun`、证据、候选规则、fallback 状态 |
| `POST /api/knowledge-validate` | 对候选规则做来源、时效、冲突、业务场景验证 | `refreshRunId` 或候选规则 | `qualityFindings`、`diffs`、`releaseGate` |
| `POST /api/agent-regression-eval` | 运行客服 Agent 回归测试 | `regressionTests`、`agentAnswers` | `passRate`、失败明细、阻断项 |
| `POST /api/knowledge-publish` | 人工确认后发布知识补丁 | `refreshRunId/approvedBy/approvalOverride/dryRun/writeKnowledgeFiles` | 写入结果、审计日志、发布闸门 |

## 6. 数据落地建议

不要直接覆盖生产知识。使用 staging 目录或数据库表：

```text
outputs/knowledge-runs/{runId}/
  refresh_input.json
  search_evidence.json
  source_candidates.json
  agent_output.json
  rule_diffs.json
  quality_findings.json
  regression_tests.json
  agent_eval_report.json
  release_gate.json
```

通过发布闸门后，再写入：

- `data/knowledge/source_registry.json`
- `data/knowledge/rule_atoms.json`
- 对应领域规则文件
- `data/knowledge/regression_tests.json`
- `docs/source_registry_notes.md`
- `docs/test_report.md`

## 7. 最小可实施版本

第一阶段只做 3 个高价值主题：

1. 燃油附加费：验证小宿能否发现最新来源，但系统不得编造金额。
2. 台风/空管特殊处理公告：验证公告有效期和适用范围。
3. 酒店品牌等级：验证品牌矩阵变化和客服误答检测。

最小闭环：

```text
watch topic -> Search -> GPT 5.4 mini -> RuleAtom staging -> sourceQuality -> regressionTests -> releasePack
```

通过这条闭环，演示时可以清楚展示：

- 小宿 Search 找到了新证据。
- GPT 5.4 mini 抽取了结构化规则。
- 系统发现了过期/错误/缺证据。
- 系统生成了知识库补丁。
- 系统生成并执行客服 Agent 测试。
- 未通过测试时自动阻断发布。

## 8. 与当前项目的差距

已具备：

- Search 和 GPT 5.4 mini 接口适配。
- `/api/research` live/mock 编排。
- `/api/knowledge-refresh` 自动刷新接口。
- `/api/knowledge-validate` 自动验证接口。
- `/api/agent-regression-eval` 客服 Agent 回归评测接口。
- `/api/knowledge-publish` dry-run/确认后发布接口。
- `sourceQuality` 来源质量检查。
- staging run 持久化到 `outputs/knowledge-runs`。
- 12 类知识域结构化数据。
- 回归测试生成器。
- 发布包和 UI 展示。

仍需补齐：

- LLM 输出 schema 从 `ruleAtoms` 扩展到完整更新包。
- 真实客服 Agent 回答执行器和 LLM judge。
- 发布后把 `rule_atoms` 同步派生到各领域规则文件。
- 定时调度和告警。
