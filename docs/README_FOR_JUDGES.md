# README For Judges

## 30 秒读懂

智行天下商旅智能体是企业 OA 内嵌的商旅规则与报销材料核验模块。员工、行政和财务在 OA 中提交差旅单和票据，系统核对航司、酒店、航变、发票和企业差旅政策，直接给出能不能报、缺什么材料、谁确认、知识库要改哪一句。

## 推荐体验路径

1. 运行 `npm install`。
2. 运行 `npm run dev`。
3. 打开 `http://localhost:3000/verify`。
4. 先看“嵌入企业 OA”，确认员工、成本中心、OA 费用单和审批人来自模拟接口。
5. 保持 `M` 舱和酒店 `568`，运行一次，观察条件通过。
6. 看“发票与材料核验”，确认系统能说明票据是否可继续提交、缺什么材料、是否可写回 OA。
7. 看“知识库更新”，选择 PDF 并点击解析，确认系统提取规则并等待负责人确认。
8. 点击“加载商务舱超标样例”或把酒店价格改为 `720`，再次运行，观察结论变成超标、需要确认或不建议报销。
9. 查看“技术详情：小宿调用记录”，确认 Search queries、deep_research preset、sessionId、memory、规则条目数量和发布状态都可见。

## 请重点看

- `AgentRunEvidencePanel`：证明小宿 API 是处理流程核心，不只是文档概念。
- `RuleAtom`：外部微规则结构化。
- `PolicyDecision`：规则判断，不让 LLM 直接判通过。
- `DisruptionEvidencePack`：航班异常证据包和补件清单。
- `KnowledgePatch` 与 `RegressionTest`：防止智能客服使用旧知识。
- `ROIWidget`：展示 RMB 618,960 的计算来源。
- `OAIntegrationPanel`：展示如何嵌入企业已有 OA。
- `InvoiceCompliancePanel`：展示票据和材料是否满足报销规定。
- `KnowledgeIngestionPanel`：展示 PDF 制度解析并入库；live 模式下由 GPT 5.4 mini 生成结构化结果。

## fallback

现场网络、小宿 Search 或 LLM API 不可用时，页面明确显示“当前使用演示数据”或“已切到备用数据”。系统仍会展示 Search queries、deep_research preset、session/memory 和本地规则知识库结果，不假装 live。
