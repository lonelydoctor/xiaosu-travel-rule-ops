# Design System

## Direction

专业 ToB、浅色 glassmorphism、投屏可读。页面使用白色半透明面板、细边框、轻阴影和深色文字。核心结构是 Timeline、Impact Map、Diff、Evidence Card、Risk Card、ROI Widget。

## Risk Colors

- Low: green
- Medium: amber
- High: orange
- Critical: red
- Unknown: gray

颜色不能单独承载含义，必须配标签和解释。

## Interaction States

所有关键按钮包含 idle、loading、success、fallback。API 失败时显示 `当前使用演示数据` 或 `已切到备用数据`，不使用技术错误文案。

## Projection Rules

主标题 36px+，核心数字 32px+，正文不低于 16px。一屏最多三列。证据入口必须靠近判断结论。
