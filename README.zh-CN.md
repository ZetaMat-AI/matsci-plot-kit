# @zetamat-ai/matsci-plot-kit

[English](./README.md) | [中文](./README.zh-CN.md)

[![npm version](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-plot-kit.svg)](https://www.npmjs.com/package/@zetamat-ai/matsci-plot-kit)
[![Live Demo](https://img.shields.io/badge/Storybook-Live%20Demo-ff4785.svg)](https://zetamat-ai.github.io/matsci-plot-kit/)
[![CI](https://github.com/ZetaMat-AI/matsci-plot-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/ZetaMat-AI/matsci-plot-kit/actions/workflows/ci.yml)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.zh-CN.md)

面向材料科学应用的高性能 **React 19** 科学可视化组件库，采用严格子路径引擎隔离的 **Plotly.js + Three.js** 双引擎架构，完整覆盖电子能带/态密度、声子色散/态密度、二维力学极坐标各向异性、线性光学光谱以及二元/三元/四元相图。

- **在线 Storybook 演示**：https://zetamat-ai.github.io/matsci-plot-kit/
- **AI Agent 资源**：[llms.txt](https://zetamat-ai.github.io/matsci-plot-kit/llms.txt) · [llms-full.txt](https://zetamat-ai.github.io/matsci-plot-kit/llms-full.txt) · [SKILL.md](https://zetamat-ai.github.io/matsci-plot-kit/SKILL.md) · [all.schema.json](https://zetamat-ai.github.io/matsci-plot-kit/schemas/all.schema.json) · [rss.xml](https://zetamat-ai.github.io/matsci-plot-kit/rss.xml)

![可交互 3D 三元相图与联动候选表格](./src/stories/assets/phase-diagram-ternary-synced.png)

<table>
  <tr>
    <td width="50%">
      <img src="./src/stories/assets/band-dos-showcase.png" alt="电子能带结构与态密度耦合图" />
      <br /><sub><b>电子能带 + 态密度</b>（单画布像素级对齐）</sub>
    </td>
    <td width="50%">
      <img src="./src/stories/assets/phase-diagram-quaternary-3d.png" alt="3D 四元相图四面体" />
      <br /><sub><b>四元 3D 相图</b>（Three.js 多色四面体凸包）</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="./src/stories/assets/mechanical-polar-showcase.png" alt="二维力学极坐标各向异性联动组" />
      <br /><sub><b>二维力学极坐标</b>（杨氏模量 / 负泊松比 / 剪切模量）</sub>
    </td>
    <td width="50%">
      <img src="./src/stories/assets/optical-spectrum-showcase.png" alt="线性光学吸收谱与各向异性联动图" />
      <br /><sub><b>线性光学光谱</b>（eV ↔ nm 原地切换与联动缩放）</sub>
    </td>
  </tr>
</table>

## 核心特性

- **严格隔离的双引擎架构**：React 19 原生 `PlotlyHost`（2D/极坐标/平面三元）+ `ThreeHost`（3D 多元相图）——2D 子路径绝不引入 `three`，3D 子路径绝不引入 `plotly.js`，`core`/`schemas`/`adapters` 零 React 依赖。
- **零重型 UI 框架依赖**：不依赖 `react-plotly.js`、Recharts、AntD、Tailwind 或 `lucide-react`；内置控件基于 `@base-ui/react`、内联 SVG 与作用域 CSS（`:where(.mpk-theme, .mpk-root)`）。
- **独立与跨布局联动**：支持单图独立使用、预对齐组合图，或通过 4 个轻量 Sync Provider 实现跨自定义页面布局联动（能量区间、悬停准星、单位切换、极角、候选结构选中）。
- **规范化契约与纯函数适配器**：内置 TypeScript 类型、开发期校验与 JSON Schema Draft 2020-12；`pymatgen`、CSV、二维刚度张量 $C_{ij}$ 及后端 DTO 转换统一隔离在 `./adapters`。
- **扁平化默认样式、主题与国际化**：单一可定制 `DEFAULT_THEME` + `--mpk-*` CSS 变量，统一同步控件、Plotly 与 Three.js 配色；内置 `en` / `zh-CN` 语言包及 `registerLocale()`。
- **高密度性能与出版级导出**：`null` 断点轨迹批处理、超阈值自动升档 `scattergl`、四元凸包去重、确定性 GPU 资源销毁，以及工具栏/Ref 触发 `PNG`/`SVG` 导出。

## 安装

按业务需要仅安装对应的渲染引擎 peer 依赖：

```bash
pnpm add @zetamat-ai/matsci-plot-kit
pnpm add plotly.js   # 用于 electronic、phonon、mechanical、optical、phase-diagram/2d
pnpm add three       # 用于 phase-diagram/3d 与 ThreeHost
```

Peer 依赖：`react >=19 <20`、`react-dom >=19 <20`、可选 `plotly.js >=2.20.0 <5.0.0`（或通过 `<MatsciPlotProvider plotly={Plotly} />` 注入 `plotly.js-dist-min`）、可选 `three >=0.152.0 <0.195.0`。

在应用入口引入一次作用域样式表：

```ts
import '@zetamat-ai/matsci-plot-kit/style.css';
```

## 快速开始

### 电子能带 + 态密度耦合图

```tsx
import { MatsciPlotProvider } from '@zetamat-ai/matsci-plot-kit';
import { adaptBandStructure, adaptDensityOfStates } from '@zetamat-ai/matsci-plot-kit/adapters';
import { BandDosChart } from '@zetamat-ai/matsci-plot-kit/electronic';
import '@zetamat-ai/matsci-plot-kit/style.css';

export function ElectronicPanel({ rawBand, rawDos }: { rawBand: unknown; rawDos: unknown }) {
  return (
    <MatsciPlotProvider locale="zh-CN" theme={{ primary: '#0f766e', bandPrimary: '#0f766e' }}>
      <BandDosChart
        band={adaptBandStructure(rawBand)}
        dos={adaptDensityOfStates(rawDos)}
        height={420}
      />
    </MatsciPlotProvider>
  );
}
```

### 统一相图（二元 / 三元 3D↔2D / 四元）与宿主表格联动

```tsx
import { adaptPhaseDiagramPlot } from '@zetamat-ai/matsci-plot-kit/adapters';
import {
  PhaseDiagram,
  PhaseDiagramSyncProvider,
  usePhaseDiagramSync,
} from '@zetamat-ai/matsci-plot-kit/phase-diagram';

function SyncedCandidateList({ points }: { points: Array<{ id: string; formula: string }> }) {
  const sync = usePhaseDiagramSync();
  return (
    <ul>
      {points.map((pt) => (
        <li key={pt.id}>
          <button
            type="button"
            aria-pressed={sync?.selectedId === pt.id}
            onClick={() => sync?.setSelectedId(sync?.selectedId === pt.id ? null : pt.id)}
          >
            {pt.formula}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function HullPanel({ apiPayload }: { apiPayload: unknown }) {
  const data = adaptPhaseDiagramPlot(apiPayload);
  return (
    <PhaseDiagramSyncProvider defaultTernaryViewMode="3d" defaultMetastableThresholdMev={50}>
      <PhaseDiagram data={data} height={500} />
      {data ? <SyncedCandidateList points={data.points} /> : null}
    </PhaseDiagramSyncProvider>
  );
}
```

### 其他领域组合图

```tsx
import { PhononBandDosChart } from '@zetamat-ai/matsci-plot-kit/phonon';
import { MechanicalPolarGroup } from '@zetamat-ai/matsci-plot-kit/mechanical';
import { OpticalSpectrumGroup } from '@zetamat-ai/matsci-plot-kit/optical';

<PhononBandDosChart dispersion={phononDisp} dos={phononDos} defaultUnit="THz" height={420} />
<MechanicalPolarGroup data={{ stiffnessTensor }} height={340} />
<OpticalSpectrumGroup data={opticalData} defaultXUnit="ev" height={360} />
```

## 子路径导出

推荐按子路径按需导入，避免打包未使用的渲染引擎：

| 子路径                                          | 主要导出                                                                                                                                                                                                                                 | 所需引擎              |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `@zetamat-ai/matsci-plot-kit`                   | `MatsciPlotProvider`、主题与国际化工具、全部图表与联动 Provider                                                                                                                                                                          | 可选                  |
| `@zetamat-ai/matsci-plot-kit/electronic`        | `BandStructureChart`、`DensityOfStatesChart`、`BandDosChart`、`EnergyRangeSyncProvider`                                                                                                                                                  | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phonon`            | `PhononBandChart`、`PhononDosChart`、`PhononBandDosChart`、`EnergyRangeSyncProvider`                                                                                                                                                     | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/mechanical`        | `MechanicalPolarChart`、`YoungsModulusChart`、`PoissonsRatioChart`、`ShearModulusChart`、`MechanicalPolarGroup`、`MechanicalAngleSyncProvider`                                                                                           | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/optical`           | `AbsorptionSpectrumChart`、`OpticalAnisotropyChart`、`OpticalSpectrumGroup`、`OpticalSyncProvider`                                                                                                                                       | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phase-diagram/2d`  | `BinaryPhaseDiagram`、`TernaryPhaseDiagram2D`、`PhaseDiagramSyncProvider`                                                                                                                                                                | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phase-diagram/3d`  | `TernaryPhaseDiagram3D`、`QuaternaryPhaseDiagram3D`、`PhaseDiagram3DScene`、`PhaseDiagramSyncProvider`                                                                                                                                   | `three`               |
| `@zetamat-ai/matsci-plot-kit/phase-diagram`     | 懒加载统一入口 `PhaseDiagram`（自动分发二元 2D / 三元 3D↔2D / 四元 3D）                                                                                                                                                                  | `plotly.js` + `three` |
| `@zetamat-ai/matsci-plot-kit/adapters`          | `adaptBandStructure`、`adaptDensityOfStates`、`adaptPhononDispersion`、`adaptPhononDos`、`adaptMechanicalPolar`、`adaptOpticalSpectrum`、`adaptPhaseDiagramPlot`、`deriveMechanicalPolarFromStiffness2D`、`computeBinaryLowerConvexHull` | 无                    |
| `@zetamat-ai/matsci-plot-kit/schemas`           | 规范化 TypeScript 类型、开发期校验器、JSON Schema Draft 2020-12 构建器                                                                                                                                                                   | 无                    |
| `@zetamat-ai/matsci-plot-kit/plotly` · `/three` | 底层 `PlotlyHost`、`ThreeHost`、`ThreeSceneEngine`、资源销毁与批处理工具                                                                                                                                                                 | 对应引擎              |
| `@zetamat-ai/matsci-plot-kit/core`              | 框架无关主题、i18n、Schema、Plotly 加载器、`ThreeSceneEngine`（零 React）                                                                                                                                                                | 可选                  |
| `@zetamat-ai/matsci-plot-kit/style.css`         | 作用域样式表（`:where(.mpk-theme, .mpk-root)`）                                                                                                                                                                                          | 无                    |

## 跨布局联动与常用 Props

| Provider                      | 同步状态                                                                                                 | 适用组件                                                                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `EnergyRangeSyncProvider`     | `yRange`、`hoverEnergy`、`frequencyUnit`（`THz` / `cm-1`）                                               | `BandStructureChart`、`DensityOfStatesChart`、`BandDosChart`、`PhononBandChart`、`PhononDosChart`、`PhononBandDosChart` |
| `MechanicalAngleSyncProvider` | `activeAngle`、`pinnedAngle`（$\theta \in [0^\circ, 360^\circ)$）                                        | `MechanicalPolarChart`、`YoungsModulusChart`、`PoissonsRatioChart`、`ShearModulusChart`                                 |
| `OpticalSyncProvider`         | `xUnit`（`ev` / `nm`）、`xRange`、`hoverX`                                                               | `AbsorptionSpectrumChart`、`OpticalAnisotropyChart`                                                                     |
| `PhaseDiagramSyncProvider`    | `selectedId`、`hoveredId`、`visibleStatuses`、`metastableThresholdMev`、`energyRange`、`ternaryViewMode` | `BinaryPhaseDiagram`、`TernaryPhaseDiagram2D`、`TernaryPhaseDiagram3D`、`QuaternaryPhaseDiagram3D`、`PhaseDiagram`      |

通用 Props：`title`、`subtitle`、`height`、`bare`（去壳无缝嵌入）、`bordered`（可选卡片边框）、`showControls`、`toolbarSlot`、`headerExtra`、`icons`（`Partial<MatsciPlotIcons>`）、`webglThreshold`（默认 `5000`）、`plotly`、`locale`、`theme`、`texts`，以及 React 19 `ref` 句柄（`exportPng` / `exportSvg` / `resetZoom` / `resetCamera`）。

## 主题与国际化

向 `<MatsciPlotProvider theme={...} />`（或单组件）传入部分 `MatsciPlotThemeTokens`，或覆写 `.mpk-theme` / `.mpk-root` 下的 `--mpk-*` CSS 变量，即可统一同步控件、Plotly 与 Three.js 画布配色：

```tsx
import { createMatsciPlotTheme, MatsciPlotProvider } from '@zetamat-ai/matsci-plot-kit';

const darkTheme = createMatsciPlotTheme({
  surface: '#0f172a',
  plotBackground: '#162033',
  ink: '#e2e8f0',
  inkMuted: '#94a3b8',
  primary: '#38bdf8',
  bandPrimary: '#38bdf8',
  phaseStable: '#38bdf8',
});

<MatsciPlotProvider locale="zh-CN" theme={darkTheme}>
  {children}
</MatsciPlotProvider>;
```

内置 `'en'` 与 `'zh-CN'` 语言包，可通过 `registerLocale('ja', partialMessages)` 注册更多语言，或通过组件 `texts` 局部覆写文案。

## 性能基准与架构说明

基于生产构建产物 `dist/*.js` 实测（`pnpm benchmark`，Node 22）：

| 基准场景                                         |    中位耗时 | 关键优化验证                                       |
| ------------------------------------------------ | ----------: | -------------------------------------------------- |
| 电子能带 + DOS（100 条能带 × 200 k 点 + 1k DOS） | **0.45 ms** | 合并为 **2 条能带轨迹**，自动升档 `scattergl=true` |
| 二元相图（10,000 点 + 下凸包计算）               | **4.40 ms** | 自动升档 `scattergl=true`                          |
| 三元 3D 坐标投影（10,000 点）                    | **0.14 ms** | 零逐点堆内存分配                                   |
| 四元凸包去重（2,058 个四面体单元）               | **7.17 ms** | 三角面 `8,232 → 4,410`（GPU 三角面减少 **46.4%**） |
| Three.js 30 轮挂载销毁审计                       | **1.57 ms** | `30/30` 几何体/材质/纹理完全释放，`0` 共享资源泄漏 |

完整双引擎架构、运行链路与性能优化规范详见 [docs/architecture-spec.md](./docs/architecture-spec.md) 及内置 JSON Schema（`@zetamat-ai/matsci-plot-kit/schemas/*.schema.json`）。

## 开发与发布

```bash
pnpm install
pnpm storybook        # 启动 Storybook 11（离线 fixture，端口 6008）
pnpm check            # vp check（Oxfmt + Oxlint）+ Vitest 5 + 构建 + 引擎隔离校验
pnpm typecheck        # TypeScript 严格类型检查
pnpm publint          # 导出与打包产物校验
pnpm benchmark        # 高密度渲染与 Three.js 生命周期基准测试
```

发布通过 `pnpm release:prepare <patch|minor|major|version>` 准备版本并推送 `v<version>` tag，由 [.github/workflows/publish-npm.yml](./.github/workflows/publish-npm.yml) 自动校验并通过 npm Trusted Publishing（OIDC + `--provenance`）发包；私有镜像发布参考 [.env.publish.example](./.env.publish.example)。

## 生态、贡献与协议

**ZetaMat-AI** 配套开源组件库：

- [`@zetamat-ai/matsci-crystal-viewer-kit`](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit) — 交互式 3D 晶体结构与声子动画查看器
- [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit) — 元素周期表与材料搜索栏组件库

欢迎 **Star**、提交 **Issue** 与 **Pull Request**，详见 [中文贡献指南](./CONTRIBUTING.zh-CN.md)（[English](./CONTRIBUTING.md)）及 [CHANGELOG.md](./CHANGELOG.md)。

本项目基于 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)（`LicenseRef-MITNC-1.0`）开源 © ZetaMat-AI contributors。
