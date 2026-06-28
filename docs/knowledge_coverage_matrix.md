# 知识库覆盖矩阵

更新时间：2026-06-27

| 知识域 | 覆盖状态 | 数据文件 | 决策逻辑 | UI 展示 | 测试 | 主要来源 | 剩余风险 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 航空公司字母子舱位与物理舱位映射 | partial | `data/knowledge/airline_cabin_knowledge.json` | `evaluateCabinPolicy` | `/verify`, `/rules`, `/watchlist` | M/C/F/W 舱位映射和风险差异 | 南航、海航、新航官方资料 | 国内航司完整 RBD 多数不公开，CZ/CA/MU/ZH 需 live fare rule 或人工确认。 |
| 同一物理舱位内子舱位升降和退改签规则 | partial | `data/knowledge/airline_fare_rules.json` | `evaluateCabinPolicy` | `/verify`, `/rules` | 同物理经济舱内改签价差不等同违规升舱 | 海航国内客票规则、新航 fare type、United Basic Economy | 具体退改费率依赖出票日期、fare basis、销售渠道和航司当期规则。 |
| 燃油附加费 | needs_live_api | `data/knowledge/airline_fee_rules.json` | `evaluateAirlineFeePolicy` | `/verify`, `/rules`, `/watchlist` | 燃油附加费规则能被加载并出现在费用说明中 | 海航客票规则、ANA fare rules、民航电子行程单公告 | 当前金额、儿童/婴儿差异和生效日期必须以出票税费明细、航司公告或报价接口确认。 |
| 航站楼和值机柜台变化 | needs_live_api | `data/knowledge/airport_operations_rules.json` | `evaluateAirportOperationImpact` | `/verify`, `/watchlist` | 航站楼/柜台变化触发客服提醒或人工确认 | 首都机场、上海机场、深圳机场、成都天府机场 | 登机口、柜台、航班状态和临时公告不能静态写死，只能作为实时查询任务。 |
| 台风 / 天气 / 空管触发的客票特殊处理 | needs_live_api | `data/knowledge/disruption_special_handling_rules.json` | `evaluateDisruptionLiability` | `/verify`, `/rules` | 台风/天气/空管触发特殊处理材料清单 | 航班正常管理规定、国航特殊处理公告样例、南航延误取消 FAQ | 临时公告有效期短，需按票号、出票日、旅行日、航班范围实时匹配。 |
| 航班延误 / 取消证明 | partial | `data/knowledge/disruption_special_handling_rules.json`, `data/knowledge/reimbursement_document_rules.json` | `evaluateDisruptionLiability` | `/verify`, `/rules` | 台风/天气/空管触发特殊处理材料清单 | 国航、东航、南航航延证明入口 | 证明入口和可查询期限会变化，动态入口需实时复核。 |
| 航司原因 vs 非航司原因导致的食宿承担 | complete | `data/knowledge/disruption_liability_rules.json` | `evaluateDisruptionLiability` | `/verify`, `/rules` | 航司原因 vs 非航司原因的食宿承担差异 | 航班正常管理规定、国航/南航/东航不正常航班规则 | 具体原因仍需航司最终证明或运行原因代码。 |
| 酒店集团子品牌等级 | partial | `data/knowledge/hotel_brand_knowledge.json` | `evaluateHotelPolicy` | `/verify`, `/rules` | 酒店子品牌等级判断 | Marriott、Hilton、IHG、Accor、华住/亚朵披露资料 | 部分国内集团品牌定位和门店价格带需持续复核。 |
| 展会 / 旺季 / 城市价格导致酒店超差标 | partial | `data/knowledge/hotel_exception_rules.json` | `evaluateHotelExceptionPolicy` | `/verify`, `/rules` | 展会/旺季导致酒店超标进入特殊申请 | 企业差旅政策模板、公开报销材料要求 | 展会日历、同城市场价和政策内可订房态需实时采集。 |
| 协议酒店价格 / 房态异常 | partial | `data/knowledge/contracted_hotel_rules.json` | `evaluateContractedHotelPolicy` | `/verify`, `/rules` | 协议满房进入特殊申请 | 企业差旅政策模板、公开报销材料要求 | 协议价、房态、缓存和供应商异常必须连接 TMC/酒店库存源。 |
| 平台外散订补救合规 | partial | `data/knowledge/off_platform_booking_rules.json`, `data/knowledge/reimbursement_document_rules.json` | `evaluateOffPlatformBookingPolicy` | `/verify`, `/rules` | 平台外散订必须补充材料 | eCFR travel services、财政部电子凭证、企业政策模板 | 散订是否允许属于企业内控制度，需要配置化审批口径。 |
| 国际差旅汇率 / 海外票据 / 垫付报销 | partial | `data/knowledge/international_expense_rules.json`, `data/knowledge/reimbursement_document_rules.json` | `evaluateInternationalExpensePolicy` | `/verify`, `/rules`, `/watchlist` | 国际差旅汇率和海外票据进入人工复核或按企业配置计算 | 国家税务总局、外汇局、中国货币网、中国银行 | 汇率日期和来源不能唯一化，海外税务/VAT/GST 需财税复核。 |

## 覆盖口径

- `complete`：已有官方或政府来源、结构化数据、决策逻辑、UI 展示和测试。
- `partial`：已有结构化数据和判断链路，但仍需企业配置、实时数据或人工复核。
- `needs_live_api`：静态知识只能定义字段、证据和判断边界，实际金额、公告、柜台或航班状态必须实时查询。
- `monitor_only`：仅作为监控主题，不自动给出业务通过结论。
- `missing`：当前没有数据、逻辑或展示。本轮 12 个指定知识域没有 `missing`。
