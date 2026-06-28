# GitHub 提交与线上 Demo 清单

这份清单用于 Hackathon 最终提交前快速检查。目标是：代码可以上传 GitHub，线上 Demo 可以通过 Vercel 使用真实 API key 调用接口。

## 1. 提交前本地检查

在项目根目录运行：

```bash
npm run pre-submit
```

这个命令会检查必要文件、常见密钥泄露风险，并依次执行：

```bash
npm run typecheck
npm test
npm run build
```

如果只想额外检查页面和 API 主流程，可再运行：

```bash
npm run smoke-test
```

## 2. 不要提交的内容

以下内容已经写入 `.gitignore`，提交前不要手动添加：

- `.env`、`.env.local`、`.env.*.local`
- `node_modules/`
- `.next/`
- `.vercel/`
- `.playwright-mcp/`
- `outputs/`
- `judge-*.png`
- `findings.md`、`progress.md`、`task_plan.md`
- `*.tsbuildinfo`

真实 API key 只放在本地 `.env.local` 或 Vercel 环境变量里，不能写进源码、README、issue、PR 描述或截图。

## 3. 首次上传 GitHub

如果当前文件夹还不是 Git 仓库：

```bash
git init
git add .
git commit -m "Initial hackathon submission"
git branch -M main
git remote add origin https://github.com/<your-account>/<your-repo>.git
git push -u origin main
```

如果使用 GitHub Desktop：

1. 选择项目根目录。
2. 创建本地仓库。
3. 确认 changed files 里没有 `.env.local`、`.next`、`node_modules`。
4. Commit。
5. Publish repository。

## 4. Vercel 线上真实 API 配置

Vercel 项目后台进入 `Settings` -> `Environment Variables`，给 `Production` 环境设置：

```text
NEXT_PUBLIC_DEMO_MODE=false
XIAOSU_SEARCH_ENDPOINT=https://aisearchapi.cloudsway.net/api/search/smart
XIAOSU_SEARCH_API_KEY=<your-smart-search-key>
LLM_API_BASE_URL=https://api.openai-next.com
LLM_API_KEY=<your-llm-key>
LLM_MODEL=gpt-5.4-mini
```

可选旧 Agent 兜底：

```text
XIAOSU_AGENT_ENDPOINT=https://api.agentsway.dev/v1/agent
XIAOSU_AGENT_API_KEY=<your-agent-key>
```

保存环境变量后必须重新部署。`NEXT_PUBLIC_DEMO_MODE` 会进入前端构建包，不重新部署不会生效。

## 5. Demo 链接验收

最终提交链接建议使用：

```text
https://<your-project>.vercel.app/verify
```

用无痕窗口打开后，提交核验单并运行规则雷达。页面运行轨迹中应看到：

- `运行模式：实时接口`
- `备用规则库状态：未采用`，或显示已使用实时接口结果

也可以在本机运行线上验收脚本：

```bash
DEMO_URL=https://<your-project>.vercel.app npm run check-live-demo
```

这个脚本不会读取或输出 API key。它会访问线上：

- `/verify`，确认 Demo 页面可访问。
- `/api/research`，确认小宿 Search 和规则研究链路没有 fallback。
- `/api/invoice-check`，确认票据核验 LLM 链路没有 fallback。
- `/api/knowledge-chat`，确认知识库问答 LLM 链路没有 fallback。

只有三条 API 都返回 `mode: "live"` 且 `fallbackActive: false`，脚本才会通过。

如果页面仍显示备用规则库，优先检查：

- Vercel 是否已经 redeploy。
- `NEXT_PUBLIC_DEMO_MODE` 是否为 `false`。
- 变量名是否完全一致。
- API key 是否有额度和权限。
- `LLM_MODEL` 是否为当前接口支持的模型名。

按失败接口定位：

- `/api/research` 失败：优先检查 `XIAOSU_SEARCH_API_KEY`、`XIAOSU_SEARCH_ENDPOINT`，以及 `LLM_API_KEY`。
- `/api/invoice-check` 失败：优先检查 `LLM_API_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`。
- `/api/knowledge-chat` 失败：优先检查 `LLM_API_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`。
- 全部都是 mock：优先检查 `NEXT_PUBLIC_DEMO_MODE=false` 是否已配置到 Production，并确认已经重新部署。
