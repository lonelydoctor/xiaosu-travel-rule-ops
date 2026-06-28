# Architecture

```mermaid
flowchart LR
  OA["OA 沙箱接口"] --> A["/verify 服务单输入"]
  IM["企业微信/飞书/钉钉消息"] --> IMW["/api/im/webhook"]
  IMW --> KBA["知识库问答/规则摘要"]
  KBA --> A
  PDF["制度/公告 PDF 上传"] --> KI["PDF 解析入库模拟"]
  INV["发票/材料上传"] --> IC["票据核验服务"]
  A --> B["Research Orchestrator"]
  B --> C["Xiaosu Search API"]
  B --> D["GPT 5.4 mini deep_research"]
  C --> E["EvidenceCard"]
  D --> F["RuleAtom"]
  E --> G["规则判断引擎"]
  F --> G
  H["TravelPolicy / 城市差标 / 职级规则"] --> G
  I["上传材料清单"] --> G
  IC --> G
  KI --> L
  G --> J["PolicyDecision"]
  G --> K["EvidencePack"]
  G --> L["KnowledgePatch"]
  G --> M["RegressionTest"]
  G --> N["ROI"]
  G --> P["辅助商旅能力"]
  P --> P1["行前提醒 / 机场风险"]
  P --> P2["航班异常应急"]
  P --> P3["酒店替代 / 散订补救"]
  P --> P4["汇率 / 电子凭证"]
  J --> O["发布状态 / 负责人确认"]
  L --> O
  M --> O
  O --> IMR["IM 摘要卡片 / 缺件提醒"]
```

## Runtime

`/verify` 是企业 OA 内嵌工作台。页面先通过 `/api/oa/context` 读取模拟 OA 上下文，再提交真实 payload：employeeTrip、question、uploadedDocuments、runMode。`researchOrchestrator` 用这些字段生成 Search queries，调用小宿 Search 和 GPT 5.4 mini 规则归纳，然后由 `policyDecisionEngine` 重算完整 `AssessmentResult`。

票据核验由 `/api/invoice-check` 根据上传文件名、当前服务单和规则判断生成结果：是否可继续提交、缺什么材料、谁确认、是否可写回 OA。知识库更新由 `/api/knowledge-ingest` 解析输入元数据，将公司制度、航司公告或酒店品牌资料提取成待确认规则，失败时回退到备用结果。

企业 IM 入口由 `/api/im/webhook` 提供沙箱回调。企业微信、飞书或钉钉消息只作为触达层，进入系统后仍复用当前 `AssessmentResult`、知识库问答和规则判断，返回可发回 IM 的摘要卡片；高风险证据和完整票据详情仍回到 OA 页面确认。

## Deterministic Layer

`lib/orchestrator/policyDecisionEngine.ts` 负责：

- `evaluateCabinPolicy`：M/W/C/F 等舱位映射到经济舱、超级经济舱、公务舱、头等舱。
- `evaluateHotelPolicy`：按子品牌定位、城市差标和员工职级判断酒店。
- `evaluateDisruptionEvidence`：检查航延证明、特殊处理公告、改签记录、延住订单、打车发票。
- `recomputeAssessment`：生成 PolicyDecision、EvidencePack、KnowledgePatch、RegressionTest、ReleasePack、AgentRunTrace 和辅助商旅能力结果。
- `travelReadiness` / `disruptionAssistant` / `hotelAlternatives` / `internationalExpense` / `voucherVerification`：把规则判断变成员工、财务和规则管理员能直接处理的提醒、材料清单、酒店替代、汇率换算和凭证查验。

小宿 API 失败时进入 mock fallback，但页面会透明展示 fallbackActive 和 fallbackReason。
