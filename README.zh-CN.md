# `@zetamat-ai/matsci-viz-kit`

面向材料科学的高性能 React 19 可视化组件库，统一基于 **Plotly.js** 与 **Three.js** 双引擎，工程构建全面采用 **Vite+（Vite 8 + Rolldown + Oxc + Vitest 5）**。

> English Documentation: [README.md](./README.md) | 架构规格书：[docs/architecture-spec.md](./docs/architecture-spec.md)

## 核心特性

- **双引擎严格按子路径隔离**：2D / 极坐标 / 三元平面图走 Plotly.js（`scatter` / `scattergl` / `scatterpolar` / `scatterternary`），三元三维与四元四面体相图走 Three.js；按子路径引入时 2D 链路绝不引入 `three`，3D 链路绝不引入 `plotly.js`，`core` / `schemas` / `adapters` 绝不引入 `react`。
- **宽版本兼容与零重依赖**：支持 React 19（`>=19 <20`）、可选 peer `plotly.js >=2.20.0 <5.0.0`（同时支持通过 Provider 注入 `plotly.js-dist-min`）与可选 peer `three >=0.152.0 <0.195.0`；移除 `react-plotly.js` 与 Recharts，不依赖 AntD / Tailwind。
- **开箱即用的国际化与可定制主题**：`<MatsciVizProvider locale="zh-CN" | "en" theme={partialTokens}>` 通过统一的语义 token 与 `--mvk-*` CSS 变量同步驱动 UI、Plotly 配色与 Three.js 场景背景；组件库不内置亮/暗模式切换逻辑，由宿主按需自由定制任意色板。
- **单用与联动双模式**：内置 `EnergyRangeSyncProvider`、`OpticalSyncProvider`、`MechanicalAngleSyncProvider`、`PhaseDiagramSyncProvider`，支持单组件受控、开箱组合组件以及跨布局同步联动。
- **深度性能优化**：自研原生 `Plotly.react` + `ResizeObserver` 宿主、`null` 合并轨迹批处理、大数据自动 `scattergl`、Three.js 原地主题/状态更新不销毁 WebGL 上下文、四元相图共享内面去重、按需渲染与视口/标签页不可见自动暂停、按需截帧导出 PNG（无需常驻 `preserveDrawingBuffer`）与严格 GPU 资源释放。
- **AI Agent 友好**：随包提供 `llms.txt`、消费侧 `SKILL.md` 与分领域 JSON Schema Draft 2020-12（`./schemas/*.schema.json`）。

## 组件清单与子路径导出

| 子路径                                        | 导出组件 / 工具                                                                                                                                                                 | 所需渲染引擎          |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `@zetamat-ai/matsci-viz-kit/electronic`       | `BandStructureChart`、`DensityOfStatesChart`、`BandDosChart`、`EnergyRangeSyncProvider`                                                                                         | `plotly.js`           |
| `@zetamat-ai/matsci-viz-kit/phonon`           | `PhononBandChart`、`PhononDosChart`、`PhononBandDosChart`、`EnergyRangeSyncProvider`                                                                                            | `plotly.js`           |
| `@zetamat-ai/matsci-viz-kit/mechanical`       | `MechanicalPolarChart`、`YoungsModulusChart`、`PoissonsRatioChart`、`ShearModulusChart`、`MechanicalPolarGroup`、`MechanicalAngleSyncProvider`                                  | `plotly.js`           |
| `@zetamat-ai/matsci-viz-kit/optical`          | `AbsorptionSpectrumChart`、`OpticalAnisotropyChart`、`OpticalSpectrumGroup`、`OpticalSyncProvider`                                                                              | `plotly.js`           |
| `@zetamat-ai/matsci-viz-kit/phase-diagram/2d` | `BinaryPhaseDiagram`、`TernaryPhaseDiagram2D`、`PhaseDiagramSyncProvider`                                                                                                       | `plotly.js`           |
| `@zetamat-ai/matsci-viz-kit/phase-diagram/3d` | `TernaryPhaseDiagram3D`、`QuaternaryPhaseDiagram3D`、`PhaseDiagram3DScene`、`PhaseDiagramSyncProvider`                                                                          | `three`               |
| `@zetamat-ai/matsci-viz-kit/phase-diagram`    | 统一自动分发组件 `PhaseDiagram`（二元 2D / 三元 3D ↔ 2D 平面切换 / 四元 3D）                                                                                                    | `plotly.js` + `three` |
| `@zetamat-ai/matsci-viz-kit/adapters`         | `adaptBandStructure`、`adaptDensityOfStates`、`adaptPhononDispersion`、`adaptPhononDos`、`adaptMechanicalPolar`、`adaptOpticalSpectrum`、`adaptPhaseDiagramPlot` 等纯数据适配器 | 无                    |
| `@zetamat-ai/matsci-viz-kit/schemas`          | 规范 TypeScript 数据类型、运行时校验器与 JSON Schema 生成器                                                                                                                     | 无                    |
| `@zetamat-ai/matsci-viz-kit/plotly`           | 底层原生 React 19 `PlotlyHost`、按需模块加载与轨迹批处理工具                                                                                                                    | `plotly.js`           |
| `@zetamat-ai/matsci-viz-kit/three`            | 底层原生 React 19 `ThreeHost`、框架无关 `ThreeSceneEngine` 与资源释放工具                                                                                                       | `three`               |
| `@zetamat-ai/matsci-viz-kit/core`             | 零 React 依赖的基础内核（主题 token、i18n、schema、Plotly 加载器、`ThreeSceneEngine`）                                                                                          | 可选                  |

## 安装与使用

```bash
pnpm add @zetamat-ai/matsci-viz-kit
# 按需安装渲染引擎：
pnpm add plotly.js
pnpm add three
```

在应用入口引入一次作用域样式：

```tsx
import '@zetamat-ai/matsci-viz-kit/style.css';
```

### 1. 电子能带 + 态密度联动图

```tsx
import { MatsciVizProvider } from '@zetamat-ai/matsci-viz-kit';
import { adaptBandStructure, adaptDensityOfStates } from '@zetamat-ai/matsci-viz-kit/adapters';
import { BandDosChart } from '@zetamat-ai/matsci-viz-kit/electronic';

export function ElectronicPanel({ rawBand, rawDos }: { rawBand: unknown; rawDos: unknown }) {
  return (
    <MatsciVizProvider locale="zh-CN" theme={{ primary: '#0f766e', bandPrimary: '#0f766e' }}>
      <BandDosChart
        band={adaptBandStructure(rawBand)}
        dos={adaptDensityOfStates(rawDos)}
        height={420}
      />
    </MatsciVizProvider>
  );
}
```

### 2. 二元 / 三元（3D ↔ 2D 平面）/ 四元相图与候选表双向联动

```tsx
import { adaptPhaseDiagramPlot } from '@zetamat-ai/matsci-viz-kit/adapters';
import { PhaseDiagram, PhaseDiagramSyncProvider } from '@zetamat-ai/matsci-viz-kit/phase-diagram';

export function HullViewer({ apiPayload }: { apiPayload: unknown }) {
  return (
    <PhaseDiagramSyncProvider defaultTernaryViewMode="3d" defaultMetastableThresholdMev={50}>
      <PhaseDiagram data={adaptPhaseDiagramPlot(apiPayload)} height={480} />
    </PhaseDiagramSyncProvider>
  );
}
```

## 开发与校验命令

```bash
pnpm install
pnpm check            # Oxfmt + Oxlint + Vitest 5 + vp pack + AI 资产生成 + 引擎隔离检查
pnpm typecheck        # TypeScript 严格类型检查
pnpm benchmark        # 万点级构图 / 轨迹批处理与 30 轮 Three.js 资源释放压测
pnpm storybook        # Storybook 11 交互文档（内置中英文与自定义主题演示）
pnpm build-storybook  # 构建静态 Storybook 及站点 AI 资产
```
