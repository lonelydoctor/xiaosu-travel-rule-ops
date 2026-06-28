# Agent Workflow

main-agent 负责全局契约、集成和最终验收。sub-agent 负责专业子任务，并按文件边界产出真实交付物。

| Agent | Tool / Skill | Output | Gate |
| --- | --- | --- | --- |
| Product Strategy Agent | brainstorming, copywriting | product_strategy.md, judging_strategy.md | 解释 ToB、差异化、小宿 API |
| UX Research Agent | Product Design get-context | user_journey.md | 覆盖四类用户与完整旅程 |
| UI Design Agent | Product Design plugin | design_system.md, UI review | 投屏、glassmorphism、fallback 状态 |
| Data Modeling Agent | TypeScript | lib/types.ts | 全部领域类型和 AssessmentResult |
| Mock Data Agent | JSON modeling | data/mock/*.json | 20 WatchTopic 和 A/B/C 三连击 |
| Xiaosu API Agent | Context7, Next Route Handlers | lib/xiaosu/* | live/mock fallback |
| Rule Intelligence Agent | deterministic rules | orchestrator modules | evidence -> RuleAtom -> decision |
| Evidence Pack Agent | evidence builder | evidencePackBuilder.ts | 员工/财务/客服可用 |
| QA Regression Agent | verification-before-completion | tests, smoke-test | build/test/smoke 必跑 |
| Demo & Pitch Agent | copywriting | demo/pitch/judge docs | 4 分钟可讲 |

main-agent 不信任 sub-agent 的完成声明，最终亲自执行 build、test、smoke 和功能验收。
