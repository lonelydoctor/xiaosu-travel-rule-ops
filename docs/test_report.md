# Test Report

更新时间：2026-06-28

## Fresh Verification Results

| Command | Result | Notes |
| --- | --- | --- |
| `npm test` | Passed | 10 个测试文件，44 个测试通过。 |
| `npm run typecheck` | Passed | `tsc --noEmit` 通过。 |
| `npm run build` | Passed | Next.js 生产构建通过，生成 38 个页面/API 路由，包含员工端、管理员端、知识自动化和 IM 沙箱接口。 |
| `npm run smoke-test` | Passed | 首次普通沙箱运行因 `listen EPERM 0.0.0.0:3057` 无法启动本地服务；使用允许 localhost 的执行环境后通过页面、API、动态 payload、知识库问答一致性和扩展接口验收。 |

## API Mode Verification

- 当前报告不记录真实密钥或原始 live 响应内容。
- Xiaosu Smart Search live probe passed: `GET /api/search/smart` returned 3 evidence results for a 南航 M 舱 query.
- OpenAI-compatible LLM live probe passed: `/v1/models` and `/v1/chat/completions` returned 200; project `runOpenAiNextJson` returned parsed JSON with `fallbackActive=false`.
- Integrated `/api/research` live path passed: 5 generated search queries, 25 evidence cards, 29 rule atoms, 11 policy decisions, `mode=live`, `fallbackActive=false`.
- Core route live checks passed for `/api/research`, `/api/rule-extract`, `/api/decision`, and `/api/generate-pack`; all returned live mode without fallback during verification.
- GPT 5.4 mini route checks passed for `/api/invoice-check`, `/api/knowledge-ingest`, `/api/knowledge-chat`, and `/api/agent-regression-eval`; all returned parseable structured results with `fallbackActive=false`.
- Knowledge automation live refresh passed after broad Search retry: `/api/knowledge-refresh` returned 6 evidence cards and 2 candidate rules; `/api/knowledge-validate` and `/api/knowledge-publish` returned live mode without fallback.
- Xiaosu Smart Search 单元测试覆盖 GET 查询、无 Bearer Authorization、空结果 fallback。
- GPT 5.4 mini 单元测试覆盖 Chat Completions 请求、JSON 解析和错误 fallback。
- `/api/research` 冒烟测试覆盖动态 payload：M 舱与 C/F 舱返回不同机票结论，568 元与 720 元返回不同酒店结论，补齐 13 项异常材料后不再继续提示同一批缺件。
- `/api/knowledge-chat` 冒烟测试覆盖当前服务单状态：C 舱问答不再引用 M 舱旧结论，720 元酒店问答不再引用 568 元旧结论。
- `/api/im/webhook` 单元测试覆盖企业 IM 沙箱消息：飞书通道可基于同一核验结果返回机票、酒店、异常材料卡片、引用规则、引用证据和负责人确认状态。
- `/api/research` 返回辅助字段：`travelReminders`、`airportRisk`、`disruptionEmergencyPlan`、`hotelAlternatives`、`offPlatformRemediation`、`fxConversions`、`voucherVerification`。

## Unit Coverage

- 舱位 M/C/F/W 映射：M 为经济舱，C/F 为公务/头等高风险，W 为超级经济舱需复核。
- 同物理经济舱内子舱位变化：价差和手续费不等同违规升舱。
- 燃油附加费：规则可加载，并进入费用说明和人工复核。
- 航站楼/值机柜台变化：不直接判报销，触发客服提醒和误机责任复核。
- 台风/天气/空管特殊处理：材料清单包含公告、航班证明、票号和改签记录。
- 航司原因 vs 非航司原因：食宿承担口径不同，非航司原因默认人工复核。
- 酒店子品牌等级：万豪万枫等按子品牌 tier，而不是按集团名粗判。
- 酒店超差标：展会/旺季/协议满房进入特殊申请，不直接驳回。
- 平台外散订：必须补充审批、不可用证明、订单、付款凭证、发票和沟通记录。
- 国际差旅：汇率和海外票据进入企业配置或财务复核。
- 来源完整性：`source_registry` 中所有 `sourceIds` 可解析。
- 假来源控制：项目知识、代码、文档和测试中不允许出现 Demo 假域名。
- Cloudsway client 适配：Smart Search 使用 GET 查询和无 Bearer Authorization；带站点/时效过滤无结果时，知识刷新会用同一 query 做宽松重试。
- GPT 5.4 mini client 适配：OpenAI-compatible Chat Completions 使用 `LLM_API_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`，支持 timeout、retry、JSON 解析和 fallback。
- 外部 API fallback：Smart Search 空结果、LLM 429/网络错误/非 JSON 会透明回到备用数据，不影响页面结构。
- OA 内嵌沙箱：可读取员工、职级、成本中心、费用单、费用行和当前审批人。
- 发票与材料核验：M 舱 + 568 元酒店 + 材料齐全可写回 OA；缺航班证明时要求补件；C 舱和 720 元酒店会阻止或等待确认。
- PDF/制度入库：live 模式下用 GPT 5.4 mini 生成规则、影响范围和负责人确认状态；失败时回到备用解析。
- 员工商旅出行手册：知识库包含章节化员工手册、结构化制度规则、PDF 入库样例和客服回归测试。
- 知识自动化接口：watch topic 可生成 staging refresh run；候选规则可验证 quality findings、diff 和 release gate；客服 Agent 答案可检测幻觉和漏证据；发布接口支持 dry-run 审计。
- 辅助商旅能力：行前规则提醒、航班异常应急助手、机场风险提醒、协议酒店替代、平台外散订补救、国际票据汇率、电子凭证查验均有数据生成和测试覆盖。
- 知识库问答一致性：当前核验结果为 C/F 舱或 720 元酒店时，问答答案读取当前 `AssessmentResult`，不会继续引用 M 舱或 568 元旧结论。
- 异常材料状态一致性：补齐材料后，材料包、应急助手、系统处理证据和发布状态不再继续报告同一批航延证明、特殊处理公告、改签记录缺件。
- 企业 IM 对话入口：新增企业微信、飞书、钉钉三类沙箱通道，消息回调复用当前服务单结果和知识库问答，不新建一套孤立逻辑。

## API and UI Coverage

- `/verify` 结论区包含舱位、酒店、航班异常、费用/材料风险。
- `/verify` 输入发生变化后会暂停旧结果展示，提示重新核验；重新运行后，员工提醒、财务矩阵、OA 回写、知识问答、发布测试都使用同一份当前结果。
- `/verify` 是员工端独立入口，覆盖自然语言问答、行程单识别、报销单草稿、发票与材料核验、航班异常补材料和差旅规则问答。
- `/admin/verify` 是管理员端独立入口，覆盖员工手册/PDF 入库、航司和酒店外部信息检查、异常服务单复核、OA 回写、发布状态和智能客服测试。
- `/employee/knowledge` 和 `/employee/expense-pack` 读取最近一次已完成核验的当前服务单；如果服务单尚未核验或输入已变更，会提示先回到差旅自助重新核验，不再展示静态样例结论。
- `/knowledge`、`/expense-pack`、`/tests`、`/release` 旧通用入口已收口到对应员工端或管理员端入口，避免角色串台和静态样例误导。
- 员工端不展示管理员后台入口；管理员端不展示员工报销入口，两者通过首页和侧边栏导航分流。
- `/watchlist` 展示 12 类知识域覆盖状态和监控主题。
- `/rules` 展示扩展后的 RuleAtom、风险、来源和材料要求。
- `/knowledge` 的知识库助手可回答 10 类业务问题，live 模式下调用 `/api/knowledge-chat`，答案来自当前 `result`、结构化规则和 GPT 5.4 mini JSON 输出。
- 烟测脚本覆盖 `/api/research`、`/api/rule-extract`、`/api/decision`、`/api/generate-pack` 的统一 `AssessmentResult` 结构。
- 烟测脚本覆盖 `/api/oa/context`、`/api/invoice-check`、`/api/knowledge-ingest`、`/api/knowledge-chat` 的完整业务结果。
- 烟测脚本覆盖 `/api/knowledge-refresh`、`/api/knowledge-validate`、`/api/agent-regression-eval`、`/api/knowledge-publish` 的知识自动化 `result`；默认走 staging/dry-run，不直接覆盖正式知识库。
- `/api/im/webhook` 可接收企业微信、飞书、钉钉消息 payload，返回可发回 IM 的摘要、缺件提醒、引用证据和负责人确认建议。
- 业务页面已替换“评委 / 比赛 / hackathon / demo / 现场演示 / 模拟接口”等赛会语境，改为企业中台可接受的“管理层摘要 / 备用规则库 / 沙箱接口 / 负责人确认”。

## Fix Log

- 本轮验收中 `npm run typecheck` 首次发现 `.next/types` 下重复生成的 `* 2.ts` 类型缓存文件；清理构建产物后，类型检查和生产构建均通过。
- 修复 `sourceQuality.ts` 中日期比较的类型错误。
- 将旧样例中的 `ra-disruption-002` 正式落为“异常费用材料包”规则，并同步到 mock 结果。
- 调整 fixture integrity 测试，避免测试代码自身字面量触发假域名误报。
- 同步 `data/mock` 演示数据到新的 `data/knowledge` 来源化知识。
- 新增 OA 上下文、票据解析、PDF 解析入库模拟数据和测试。
- 修复票据核验逻辑：识别到航班取消通知时，即使还未上传打车发票，也要要求航班取消/延误证明、特殊处理公告和改签记录。
- 接入 Cloudsway Smart Search，并将 deep_research 规则抽取、票据核验、知识入库、客服回归答案生成和知识库问答切到 GPT 5.4 mini。
- 实现 4 个知识自动化 API：refresh、validate、agent regression eval、publish，并新增 route 级测试。
- 将知识自动化 staging 结果写入 `outputs/knowledge-runs`，发布接口默认 dry-run，只有人工确认和写入开关同时满足时才写正式知识文件。
- 新增员工商旅出行手册，补齐内部制度层 mock，包括事前审批、平台预订、职级舱位、城市差标、航班异常、国际差旅、票据合规和知识发布闸门。
- 新增辅助商旅能力后端：`travelReadiness`、`disruptionAssistant`、`hotelAlternatives`、`internationalExpense`、`voucherVerification`。
- `/verify` 重构为三角色企业中台工作台，并新增 11 个业务组件。
- 修复规则归纳 client：live 模式优先调用 GPT 5.4 mini；旧 Xiaosu Agent API 仅作为通用 LLM 未配置时的兼容备用。
- 烟测增加本地请求重试，避免 Next dev server 首次编译时偶发连接中断。
- 新增 `/api/knowledge-chat`，前端知识库助手优先调用 live LLM，失败时使用同一套本地业务兜底答案。
- 知识刷新新增宽松 Search 重试，带站点/时效过滤无结果时会用同一 query 再查一次，减少不必要 fallback。
- 修复 `/verify` 输入变更后的旧结果残留：舱位、酒店价格、问题或上传材料变更后，旧核验结果会暂停展示，知识问答需重新运行后才可使用。
- 修复知识库问答兜底逻辑：当前舱位能报销、当前酒店是否超标、航班异常缺件等问题均读取当前服务单的规则判断、证据和负责人角色。
- 修复补齐异常材料后的状态一致性：完整 13 项材料上传后，系统处理证据记录完整材料列表，异常材料状态改善，不再显示同一批缺件。
- 修复企业中台页面的赛会语境：业务主路径不再出现“评委、比赛、hackathon、demo、现场演示、模拟接口”等表达。
- 新增企业 IM 对话入口：页面展示企业微信、飞书、钉钉通道；`/api/im/webhook` 提供沙箱消息回调；测试覆盖 IM 回复卡片与当前核验结果一致。
- 修复 `/employee/knowledge` 静态样例问题：员工知识问答改为读取浏览器内当前服务单状态；没有完成核验时不回答旧 M 舱/568 元结论。
- 修复 `/employee/expense-pack` 静态材料包问题：材料清单改为展示当前单摘要、已上传材料、待补材料、负责人和下一步。
- 修复 `/verify` 右侧待办硬编码：待办提醒改为根据当前规则判断和材料缺口生成，补齐 13 项材料后不再继续提示同一批缺件。
- 强化 `/admin/verify` 后台流程：新增审核进度，操作可推进“接收员工服务单、核查外部事实、解析补充材料、发布前确认”。
- 强化发布与测试闭环：回归测试表新增运行状态、失败原因；发布状态可本地标记负责人确认；发布包新增 OA 回写预览和发布前确认动作。
- 修复首页 1280 宽布局风险：标题允许自然换行，右侧入口卡片收窄，避免标题与入口卡片遮挡。

## Known Constraints

- 本地沙箱默认禁止访问 localhost，smoke-test 需要提升权限后才能完整访问页面和 API。
- OA 当前使用沙箱接口；真实企业部署时需要替换成企业 OA、费控和知识库写入接口。票据解析和 PDF 入库已接入 GPT 5.4 mini，但当前示例仍不读取真实文件正文，只基于文件名/元数据和服务单上下文生成结构化结果。
- 燃油附加费、特殊处理公告、机场柜台/登机口、协议酒店房态和汇率仍需要 live API 或人工复核。
- 国内航司完整 RBD 不公开时，测试只验证风险口径，不把行业表当成确定事实。
