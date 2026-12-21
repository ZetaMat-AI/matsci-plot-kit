# 贡献指南（@zetamat-ai/matsci-plot-kit）

[中文](./CONTRIBUTING.zh-CN.md) | [English](./CONTRIBUTING.md)

感谢你关注并支持 `@zetamat-ai/matsci-plot-kit`！我们非常欢迎社区的 **Star**、**Issue** 和 **Pull Request**。

## 参与方式

- **点亮 Star**：如果你觉得项目有帮助，欢迎在 GitHub 点 Star 支持。
- **反馈问题与建议**：欢迎提交 [GitHub Issue](https://github.com/ZetaMat-AI/matsci-plot-kit/issues) 报告 bug、反馈兼容性问题或提出新图表/适配器需求。
- **提交代码与文档**：欢迎提交 PR 参与 bug 修复、性能优化、数据适配器扩展、测试补充、文档完善、可访问性提升或国际化支持。

## 本地开发环境

环境要求：

- Node.js `^20.19.0` 或 `^22.12.0`
- `pnpm`（`11.x`，由 `packageManager` / Corepack 管理）

克隆仓库并安装依赖：

```bash
git clone https://github.com/ZetaMat-AI/matsci-plot-kit.git
cd matsci-plot-kit
pnpm install
```

常用开发与检查命令：

```bash
pnpm storybook        # 启动本地 Storybook 11 预览（端口 6008）
pnpm exec vp check    # 执行 Oxfmt 格式校验与 Oxlint 检查
pnpm typecheck        # 执行 TypeScript 严格类型检查
pnpm test             # 运行 Vitest 5 单元与 Schema 契约测试
pnpm build            # 构建 ESM 产物、类型声明、CSS 与根级 AI 资产
pnpm check:isolation  # 全量传递式 ESM 引擎隔离校验
pnpm publint          # 校验 package.json 导出与发包产物
pnpm benchmark        # 运行万点级批处理/凸包与 30 轮 Three.js 资源释放压测
pnpm check            # 一键执行 vp check + test + build + check:isolation
```

## 架构约束守则

提交 PR 前，请确保变更遵守以下核心工程原则（详见 [AGENTS.md](./AGENTS.md)）：

1. **零重型业务 UI 依赖**：不要引入 `antd`、`@lobehub/ui`、`tailwindcss`、`recharts`、`react-plotly.js` 或 `lucide-react`。内置基础控件统一基于 `@base-ui/react`、内联 SVG 与作用域样式（`:where(.mpk-theme, .mpk-root)`）。
2. **严格按子路径隔离引擎**：
   - `./plotly`、`./electronic`、`./phonon`、`./mechanical`、`./optical`、`./phase-diagram/2d` 绝不可引入 `three`。
   - `./three` 与 `./phase-diagram/3d` 绝不可引入 `plotly.js`。
   - `./core`、`./schemas`、`./adapters` 绝不可引入 `react` 或 `react-dom`。
3. **规范数据契约与纯适配器分离**：图表组件只接收 `src/schemas/*` 定义的规范数据结构；后端 DTO、pymatgen、CSV 或弹性张量转换统一放在 `src/adapters/*`。
4. **可定制主题与国际化**：所有色值通过 `useMatsciPlot()` 读取 `MatsciPlotThemeTokens`（`--mpk-*`），所有界面文案通过 `MatsciPlotMessages` 读取，不在组件内硬编码固定色板或单语种文案。
5. **维护 AI 资产提取标记**：请保留源码中的 `// @agent-extract-start:<id>` 与 `// @agent-extract-end:<id>` 标记，确保 `pnpm build` 生成的 `llms.txt`、`llms-full.txt` 与 `schemas/*.schema.json` 与源码类型始终一致。

## Pull Request 规范

1. **重大变更先开 Issue 讨论**：涉及破坏性变更、新增图表领域或修改 Schema 契约前，建议先在 Issue 中讨论设计方案。
2. **保持 PR 聚焦、提交原子化**：每个 commit 聚焦单一职责，方便代码评审与回滚。
3. **补充测试**：修复 bug、新增适配器或交互行为时，请同步补充 Vitest 测试用例。
4. **提交前通过全量校验**：确保本地 `pnpm check`、`pnpm typecheck` 与 `pnpm publint` 均为 0 error / 0 warning。
5. **使用清晰的提交信息**：推荐 Conventional Commits（如 `feat(phase-diagram): ...`、`fix(optical): ...`、`perf(three): ...`、`docs: ...`）。

## 行为准则

请在 Issue、讨论和 Code Review 中保持友善、尊重与建设性的沟通氛围。

## 开源协议

提交贡献即表示你同意你的代码与文档按本仓库的 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) 发布。
