# 智行天下商旅智能体提交说明

## 一句话应用场景

面向企业差旅报销场景，把员工差旅单、票据材料、航司/酒店/航变规则和企业政策统一交给智能体核验，自动判断能不能报、缺什么材料、由谁确认，以及知识库需要更新哪一句。

## 技术架构

项目采用 Next.js App Router + React + TypeScript 构建前后端一体应用；前端提供员工端、管理员端和规则运营工作台，后端通过 Next.js API Routes 编排小宿 Search、OpenAI-compatible LLM、规则抽取、票据核验、知识库问答和 fallback 规则库。核心规则不直接交给 LLM 判定，而是先抽取 `RuleAtom`、证据卡和材料清单，再由确定性策略引擎输出 `PolicyDecision`、`EvidencePack`、`KnowledgePatch` 和客服回归测试。

## 核心体验路径

- 员工端：`/verify`
- 管理员端：`/admin/verify`
- 知识库与发布：`/admin/knowledge`、`/admin/release`
- 推荐本地启动：`npm install` 后运行 `npm run dev`

## API key 与线上 Demo

真实 API key 不提交到 GitHub，只在 Vercel 环境变量中配置：

```text
NEXT_PUBLIC_DEMO_MODE=false
XIAOSU_SEARCH_ENDPOINT=https://aisearchapi.cloudsway.net/api/search/smart
XIAOSU_SEARCH_API_KEY=<your-smart-search-key>
LLM_API_BASE_URL=https://api.openai-next.com
LLM_API_KEY=<your-llm-key>
LLM_MODEL=gpt-5.4-mini
```

部署后可运行：

```bash
DEMO_URL=https://你的项目.vercel.app npm run check-live-demo
```

该命令会验证线上 `/api/research`、`/api/invoice-check` 和 `/api/knowledge-chat` 是否都在 live 模式运行且没有 fallback。

## 提交前验证

本次仓库提交前使用：

```bash
npm run pre-submit
```

该命令包含必要文件检查、密钥泄露扫描、TypeScript 类型检查、Vitest 测试和 Next.js 生产构建。
