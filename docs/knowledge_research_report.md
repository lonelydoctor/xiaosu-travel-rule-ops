# 企业商旅规则知识库调研报告

更新时间：2026-06-27

## 结论摘要

本轮把知识库从 Demo mock 升级为可追溯的结构化规则平台。新增 `data/knowledge` 目录，覆盖 12 类商旅知识域；所有规则都挂接 `source_registry`；高风险或强时效结论默认进入人工复核或实时查询，不再把不可确认的票规、RBD、燃油附加费、航班公告写成确定事实。

本轮调研采用 6 个并行分工：航司舱位/票规/燃油、机场运行、航班异常/特殊处理/责任、酒店品牌/协议房态、平台外散订/材料、国际差旅/汇率/海外票据。落库后增加了来源质量检测、覆盖矩阵、客服 Agent 回归测试集和发布阻断口径。

2026-06-27 追加：新增 `员工商旅出行手册` 作为企业内部制度层，参考大型互联网公司常见员工手册结构，但不引用字节跳动、阿里巴巴等非公开员工手册作为官方事实。手册已落为人读文档、结构化 JSON 和 RuleAtom，可用于 mock 审批、报销、PDF 入库和客服 Agent 回归测试。

## 初始项目审计

| 维度 | 升级前状态 | 主要问题 | 本轮处理 |
| --- | --- | --- | --- |
| 航司舱位 | 有 `airline_cabin_knowledge.json` 和舱位页面 | 样例化，来源弱，缺少 RBD 不公开的风险提示 | 改为来源化映射，M/C/F/W 覆盖测试，无法确认项标记人工确认。 |
| 航司票规 | 有少量 mock | 退改签和同物理舱位价差口径粗 | 增加同物理舱位价差规则，避免把经济舱内价差误判为升舱。 |
| 酒店品牌 | 有品牌 mock 和页面 | 容易按集团名粗判高端 | 改为子品牌 tier，增加来源、置信度和 tier rationale。 |
| 航班异常 | 有案例和证据包 | 材料清单不完整，责任归因不足 | 增加特殊处理、证明、食宿承担、异常费用材料包。 |
| Watch topic | 有监控主题 | 覆盖不满 12 域，未关联规则文件 | 改为 12 域覆盖，关联数据文件和 live API 风险。 |
| EvidenceCard/RuleAtom | 有少量样例 | 存在 Demo 式来源，规则条目不足 | 替换为真实 sourceIds，RuleAtom 扩展到 14 条。 |
| 决策逻辑 | 主要覆盖舱位/酒店/航变 | 费用、机场、国际、散订缺逻辑 | 新增 8 个规则评估函数。 |
| UI | 有核验台、规则页、监控页 | 不能展示完整覆盖状态 | 新增知识覆盖矩阵，核验结论包含费用/材料风险。 |
| 测试 | 有基础测试 | 不覆盖 12 域和来源完整性 | 扩展到 19 个测试，包含来源解析和禁用假域名。 |

升級前未充分覆盖或完全缺失的领域包括：燃油附加费、航站楼和值机柜台变化、航司原因/非航司原因食宿承担、展会旺季超标、协议酒店房态异常、平台外散订、国际汇率和海外票据。旧数据中的低可信问题主要是来源不统一、Demo 化链接、未区分官方来源与政策模板、未标注时效性。

## 调研分工和主要发现

### A. 航司舱位、票规、燃油附加费

- 中国航司完整字母子舱位/RBD 往往不在官网完整公开，不能凭行业表自动定论。
- 海航官网可确认较多国内客票使用规则；新航可确认 fare type 与 booking class 关系；United、American、British Airways、Lufthansa、ANA 多数只公开票价产品或运输条件，不能推出完整 RBD 表。
- 国内燃油附加费当前金额不能静态写死。规则应读取出票税费明细、航司报价或最新公告，并保留成人、儿童、婴儿差异字段。
- 数据落库：`airline_cabin_knowledge.json`、`airline_fare_rules.json`、`airline_fee_rules.json`。

### B. 机场运行、航站楼、值机柜台

- 首都、上海、深圳、成都天府等机场能提供出发指南、截载时间、航空公司柜台等官方信息。
- 航站楼、柜台、登机口和航班状态变化只应触发客服提醒、用车缓冲和误机责任复核，不直接判定报销。
- 数据落库：`airport_operations_rules.json`，覆盖 `needs_live_api`。

### C. 航班异常、特殊处理、证明、食宿承担

- 《航班正常管理规定》可支持承运人原因与非承运人原因食宿承担差异：承运人原因通常由承运人提供服务；天气、空管等非承运人原因通常协助安排、费用自理；经停地或备降另有服务责任。
- 台风、暴雨、空管等特殊处理公告必须逐字段匹配票号、出票日、旅行日、航班范围和有效期。
- 航延/取消证明有航司官方入口，但入口和期限会变化。
- 数据落库：`disruption_special_handling_rules.json`、`disruption_liability_rules.json`、`reimbursement_document_rules.json`。

### D. 酒店品牌、展会旺季、协议酒店

- 酒店等级必须按子品牌判断。万豪万枫、希尔顿花园、全季、亚朵等不能仅凭集团名判为豪华或高端。
- 展会、旺季、城市价格异常导致超差标时，应进入特殊申请，并要求展会日历、同城价格样本、无房/超协议价截图和审批说明。
- 协议酒店满房、协议价不可订、平台价格倒挂、临时延住属于库存和供应异常，需要 TMC/酒店库存日志。
- 数据落库：`hotel_brand_knowledge.json`、`hotel_exception_rules.json`、`contracted_hotel_rules.json`。

### E. 平台外散订、补救合规、票据材料

- 平台外散订没有统一外部规则，属于企业内控制度。合理场景包括协议满房、系统故障、紧急改签、航班异常延住、目的地临时管制。
- 必备材料包括例外原因、审批记录、不可用证明、订单、发票、付款凭证、沟通记录、比价证明。
- 数据落库：`off_platform_booking_rules.json`、`reimbursement_document_rules.json`。

### F. 国际差旅、汇率、海外票据、垫付报销

- 汇率口径必须配置化，不能把交易日、入账日、报销日、公司指定汇率、外汇市场中间价或银行牌价中的任一种写成唯一正确。
- 海外 receipt、invoice、tax invoice 与中国发票不同，应要求原币金额、税费、商户、日期、付款证明、业务目的和行程证明。
- 外币大额垫付、现金小票、缺字段票据应进入财务人工复核。
- 数据落库：`international_expense_rules.json`、`reimbursement_document_rules.json`。

## 数据和代码落库

新增知识数据：

- `data/knowledge/source_registry.json`
- `data/knowledge/airline_cabin_knowledge.json`
- `data/knowledge/airline_fare_rules.json`
- `data/knowledge/airline_fee_rules.json`
- `data/knowledge/airport_operations_rules.json`
- `data/knowledge/disruption_special_handling_rules.json`
- `data/knowledge/disruption_liability_rules.json`
- `data/knowledge/hotel_brand_knowledge.json`
- `data/knowledge/hotel_exception_rules.json`
- `data/knowledge/contracted_hotel_rules.json`
- `data/knowledge/off_platform_booking_rules.json`
- `data/knowledge/international_expense_rules.json`
- `data/knowledge/reimbursement_document_rules.json`
- `data/knowledge/employee_travel_handbook.json`
- `data/knowledge/employee_travel_policy_rules.json`
- `data/knowledge/coverage_matrix.json`
- `data/knowledge/agent_quality_checks.json`
- `data/knowledge/regression_tests.json`

兼容演示数据：

- `data/mock/airline_cabin_knowledge.json`
- `data/mock/airline_fare_rules.json`
- `data/mock/hotel_brand_knowledge.json`
- `data/mock/evidence_cards.json`
- `data/mock/rule_atoms.json`
- `data/mock/watch_topics.json`
- `data/mock/regression_tests.json`
- `data/mock/sample_assessment_result.json`

核心代码：

- `lib/types.ts` 增加来源、规则、覆盖、费用、机场、国际、报销材料等类型。
- `lib/knowledge/loadKnowledge.ts` 统一加载知识库。
- `lib/knowledge/sourceQuality.ts` 检测来源缺失、低可信、过期和高风险缺官方来源。
- `lib/knowledge/coverage.ts` 汇总 12 域覆盖状态。
- `lib/orchestrator/policyDecisionEngine.ts` 增加费用、机场、责任、酒店例外、协议酒店、散订、国际、材料评估函数。
- `components/KnowledgeCoverageMatrix.tsx` 展示覆盖矩阵和 Agent 自动质检能力。
- `components/KnowledgeBaseAssistant.tsx` 改为从结构化知识和当前 result 回答 10 类业务问题。

## 小宿能力方案

本次更新后，平台的 Agent 能力不只体现在“回答规则”，而是体现在知识运营闭环：

1. 自动发现变更：小宿 Search 按 watchlist 生成查询任务，覆盖航司公告、机场公告、酒店品牌矩阵、票据/汇率政策和企业配置缺口。
2. 自动检查过期：`agent_quality_checks.json` 定义 freshness 检测，强时效知识若超过有效期或缺 `effectiveDate/expiryDate`，标记 `needs_live_api` 或阻断发布。
3. 自动检查错误：对比新旧 RuleAtom，发现把 M 舱误判为公务舱、把经济舱内价差误判为违规升舱、把天气原因食宿说成航司承担等错误口径。
4. 自动检查缺证据：`sourceQuality.ts` 验证每条规则的 `sourceIds`，高风险规则缺官方来源时必须 `humanReviewRequired: true`。
5. 自动生成补丁：决策引擎输出 `knowledgePatches`，包括知识库、客服话术、报销材料清单和发布阻断状态。
6. 自动生成测试集：`regressionTestGenerator.ts` 根据 policy decisions 生成客服 Agent 测试，覆盖误答、漏答、幻觉三类失败模式。
7. 自动发布闸门：有 blocking regression test、critical 人工复核或来源缺失时，`releasePack.canRelease` 为 false。

## 官方来源与行业参考边界

官方/政府来源支撑的结论：

- 航班正常管理、旅客服务、航班异常证明、承运人/非承运人原因食宿承担。
- 机场出发、截载、柜台和旅客须知的静态字段。
- 酒店集团公开品牌矩阵。
- 电子凭证、数电票、发票查验、电子行程单、税前扣除、外汇中间价。

仅作为行业参考或配置模板的内容：

- 未公开完整 RBD 的国内航司舱位表。
- 协议酒店满房、价格倒挂、平台故障、散订补救审批。
- 展会/旺季超标的审批口径。
- 海外票据字段和汇率日期选择。

这些内容已在数据中以 `confidence`、`humanReviewRequired`、`coverageStatus` 或 `needsLiveApi` 标记，不能自动通过。
