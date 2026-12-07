# `@zetamat-ai/matsci-viz-kit`

面向材料科学的高性能 React 19 可视化组件库，统一基于 **Plotly.js** 与 **Three.js** 双引擎，工程构建全面采用 **Vite+（Vite 8 + Rolldown + Oxc + Vitest 5）**。

> English Documentation: [README.md](./README.md) | 架构规格书：[docs/architecture-spec.md](./docs/architecture-spec.md)

## 核心特性

- **双引擎严格按子路径隔离**：2D / 极坐标 / 三元平面图走 Plotly.js（`scatter` / `scattergl` / `scatterpolar` / `scatterternary`），三元三维与四元四面体相图走 Three.js；按子路径引入时 2D 不带 Three.js、3D 不带 Plotly.js。
- **宽版本兼容与零重依赖**：支持 React 19（`>=19 <20`）、可选 peer `plotly.js >=2.20.0 <5.0.0`（同时支持通过 Provider 注入 `plotly.js-dist-min`）与可选 peer `three >=0.152.0 <0.195.0`；移除 `react-plotly.js` 与 Recharts，不依赖 AntD / Tailwind。
- **开箱即用的国际化与可定制主题**：`<MatsciVizProvider locale="zh-CN" | "en" theme={partialTokens}>` 通过统一的语义 token 与 `--mvk-*` CSS 变量同步驱动 UI、Plotly 配色与 Three.js 场景背景；组件库不内置亮/暗模式切换逻辑，由宿主按需自由定制任意色板。
- **单用与联动双模式**：内置 `EnergyRangeSyncProvider`、`OpticalSyncProvider`、`MechanicalAngleSyncProvider`、`PhaseDiagramSyncProvider`，支持单组件受控与跨布局同步联动。
- **深度性能优化**：自研原生 `Plotly.react` + `ResizeObserver` 宿主、`null` 合并轨迹批处理、大数据自动 `scattergl`、Three.js 原地主题/状态更新不销毁 WebGL 上下文、按需渲染与视口/标签页不可见自动暂停、按需截帧导出 PNG（无需常驻 `preserveDrawingBuffer`）与严格 GPU 资源释放。
- **AI Agent 友好**：随包提供 `llms.txt`、消费侧 `SKILL.md` 与分领域 JSON Schema Draft 2020-12（`./schemas/*.schema.json`）。

## 安装与使用

```bash
pnpm add @zetamat-ai/matsci-viz-kit
# 按需安装渲染引擎：
pnpm add plotly.js
pnpm add three
```

```tsx
import { MatsciVizProvider } from '@zetamat-ai/matsci-viz-kit';
import '@zetamat-ai/matsci-viz-kit/style.css';

export function App({ children }: { children: React.ReactNode }) {
  return (
    <MatsciVizProvider locale="zh-CN" theme={{ primary: '#0f766e', bandPrimary: '#0f766e' }}>
      {children}
    </MatsciVizProvider>
  );
}
```
