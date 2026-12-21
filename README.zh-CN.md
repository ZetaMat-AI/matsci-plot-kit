# @zetamat-ai/matsci-plot-kit

[中文](./README.zh-CN.md) | [English](./README.md)

[![npm version](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-plot-kit.svg)](https://www.npmjs.com/package/@zetamat-ai/matsci-plot-kit)
[![Live Demo](https://img.shields.io/badge/Storybook-%E5%9C%A8%E7%BA%BF%E6%BC%94%E7%A4%BA-ff4785.svg)](https://zetamat-ai.github.io/matsci-plot-kit/)
[![CI](https://github.com/ZetaMat-AI/matsci-plot-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/ZetaMat-AI/matsci-plot-kit/actions/workflows/ci.yml)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.zh-CN.md)

`@zetamat-ai/matsci-plot-kit` 是一个面向材料科学展示场景的开源高性能 **React 19** 科学可视化组件库。它采用严格按子路径隔离的 **Plotly.js + Three.js** 双引擎架构，并基于 **Vite+（Vite 8 + Rolldown + Oxc + Vitest 5）** 构建，覆盖电子能带/态密度、声子色散/态密度、二维力学极坐标各向异性、线性光学吸收与各向异性，以及二元/三元/四元相图（2D & 3D）。

- **在线 Storybook 演示**：https://zetamat-ai.github.io/matsci-plot-kit/
- **面向 AI Agent / 订阅**：[llms.txt](https://zetamat-ai.github.io/matsci-plot-kit/llms.txt) · [llms-full.txt](https://zetamat-ai.github.io/matsci-plot-kit/llms-full.txt) · [SKILL.md](https://zetamat-ai.github.io/matsci-plot-kit/SKILL.md) · [all.schema.json](https://zetamat-ai.github.io/matsci-plot-kit/schemas/all.schema.json) · [rss.xml](https://zetamat-ai.github.io/matsci-plot-kit/rss.xml)

![三元 3D 相图与候选结构双向联动演示](./src/stories/assets/phase-diagram-ternary-synced.png)

<table>
  <tr>
    <td width="50%">
      <img src="./src/stories/assets/band-dos-showcase.png" alt="电子能带与态密度耦合联动图" />
      <br /><sub><b>电子能带 + 态密度（Band + DOS）</b>（单画布像素对齐）</sub>
    </td>
    <td width="50%">
      <img src="./src/stories/assets/phase-diagram-quaternary-3d.png" alt="四元 3D 四面体相图" />
      <br /><sub><b>四元 3D 四面体相图</b>（Three.js 多色去重凸包）</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="./src/stories/assets/mechanical-polar-showcase.png" alt="二维力学极坐标三联图" />
      <br /><sub><b>二维力学极坐标各向异性</b>（杨氏模量 / 负泊松比 / 剪切模量）</sub>
    </td>
    <td width="50%">
      <img src="./src/stories/assets/optical-spectrum-showcase.png" alt="线性光学吸收与各向异性联动双图" />
      <br /><sub><b>线性光学吸收与各向异性</b>（原地 eV ↔ nm 切换与缩放联动）</sub>
    </td>
  </tr>
</table>

## 概览

`matsci-plot-kit` 是专为生产级材料科学前端应用打造的可复用科学图表工具包。它不绑定任何重型业务 UI 框架或老旧包装层，而是直接在 React 19 上封装了原生 **Plotly.js**（2D / 极坐标 / 三元平面）与 **Three.js**（3D 多元相图）宿主运行时，并配套规范 JSON Schema、纯数据适配器、跨布局同步上下文、内置中英双语国际化以及可自由定制的语义主题体系。

如果本项目对你有帮助，欢迎到 [GitHub](https://github.com/ZetaMat-AI/matsci-plot-kit) 点个 **Star**，也非常欢迎提交 **Issue** 和 **Pull Request**！

## 包发布状态

本包的开源版本发布在 npm 公共仓库（`@zetamat-ai` 组织）：

```bash
pnpm add @zetamat-ai/matsci-plot-kit
# 或
npm install @zetamat-ai/matsci-plot-kit
```

它不是一个“页面级应用组件集合”，而是一个专注于材料科学图表可视化的底层能力包。你可以把它理解为：

- 一套双引擎严格隔离、以规范 JSON Schema 驱动的科学渲染运行时
- 一组默认平铺无冗余卡片、支持单用与跨布局联动的出版级图表组件
- 一个经过万点级批处理、WebGL 生命周期与资源释放验证的工程化组件库

如果你只是想快速接入，直接看[快速开始](#快速开始)和[常用 Props 与同步上下文](#常用-props-与同步上下文)。  
如果你要维护或二次扩展，建议重点阅读[组件与架构概览](#组件与架构概览)、[核心运行链路](#核心运行链路)和[高性能设计与已实现优化](#高性能设计与已实现优化)。

## 目录

1. [项目定位](#项目定位)
2. [核心特性](#核心特性)
3. [为什么这个包值得单独存在](#为什么这个包值得单独存在)
4. [安装](#安装)
5. [对外导出](#对外导出)
6. [快速开始](#快速开始)
7. [常用 Props 与同步上下文](#常用-props-与同步上下文)
8. [规范数据契约与纯适配器](#规范数据契约与纯适配器)
9. [组件与架构概览](#组件与架构概览)
10. [核心运行链路](#核心运行链路)
11. [高性能设计与已实现优化](#高性能设计与已实现优化)
12. [交互与展示能力](#交互与展示能力)
13. [主题定制、样式系统与国际化](#主题定制样式系统与国际化)
14. [导出能力](#导出能力)
15. [宿主集成建议](#宿主集成建议)
16. [AI Agent 友好资源](#ai-agent-友好资源)
17. [开发命令](#开发命令)
18. [发布](#发布)
19. [参与贡献](#参与贡献)
20. [开源协议](#开源协议)

## 项目定位

`matsci-plot-kit` 的边界非常清晰：

- 接收结构清晰的规范科学数据（TypeScript + JSON Schema Draft 2020-12 校验）
- 基于原生 Plotly.js 与 Three.js 运行时渲染高交互、容器自适应的 2D、极坐标、三元与 3D 图表
- 同时满足“单图独立嵌入”与“多图/候选表跨区域联动”两类常见业务场景
- 允许宿主通过主题 token、CSS 变量、多语言词典、图标覆写与工具栏插槽完成深度定制，无需 fork 源码

它负责：

- **电子结构**：`BandStructureChart`、`DensityOfStatesChart`、`BandDosChart`（支持自旋极化与 SOC 分裂）
- **声子性质**：`PhononBandChart`、`PhononDosChart`、`PhononBandDosChart`（支持 `THz ↔ cm⁻¹` 原地切换）
- **二维力学各向异性**：`YoungsModulusChart`、`PoissonsRatioChart`、`ShearModulusChart`、`MechanicalPolarChart`、`MechanicalPolarGroup`（支持负泊松比零交叉精确插值与 $C_{ij}$ 刚度矩阵直接推导）
- **线性光学谱**：`AbsorptionSpectrumChart`、`OpticalAnisotropyChart`、`OpticalSpectrumGroup`（支持 `eV ↔ nm` 原地切换与可见区 Y 轴自动重缩放）
- **相图（2D & 3D）**：`BinaryPhaseDiagram`、`TernaryPhaseDiagram2D`、`TernaryPhaseDiagram3D`、`QuaternaryPhaseDiagram3D` 以及懒加载统一分发器 `PhaseDiagram`（内置三元 `3D ↔ 2D 平面` 切换）
- **纯数据适配器**：`src/adapters/*` 负责将 `pymatgen`、CSV 原始表、弹性刚度张量与后端 DTO 转换为规范 Schema

它**不**负责：

- 宿主页面路由、接口请求、鉴权或数据缓存
- 周期表检索 UI 或 3D 晶体结构查看器（由同系列 `ZetaMat-AI` 生态包独立提供）
- 后端多元相图凸包求解服务或宿主业务表单编排

## 核心特性

- **双引擎统一策略**：所有 2D / 极坐标 / 三元平面图走 Plotly.js（`scatter` / `scattergl` / `scatterpolar` / `scatterternary`），3D 多元相图走 Three.js。
- **严格按子路径隔离引擎**：`unbundle: true` 细粒度 ESM 导出，每次构建自动执行全量传递式模块依赖图审计 —— 2D 子路径绝不引入 `three`，3D 子路径绝不引入 `plotly.js`，`core`/`schemas`/`adapters` 绝不引入 `react`。
- **零重型业务 UI 依赖**：不依赖 `react-plotly.js`、Recharts、AntD、Tailwind 或 `lucide-react`；内置交互控件基于 `@base-ui/react`、内联 SVG 与零优先级冲突作用域样式（`:where(.mpk-theme, .mpk-root)`）。
- **单用与联动双模式**：既支持单组件受控，也提供开箱组合组件与 4 套轻量级同步 Context Provider，跨任意页面布局联动。
- **默认扁平平铺展示**：去除了多余的嵌套卡片边框与阴影（如确实需要卡片框可显式开启 `bordered`），联动图上下画框与网格线像素对齐，状态图例采用轻量无框交互胶囊。
- **宿主主导的主题与内置国际化**：单一干净的 `DEFAULT_THEME`，通过局部语义 token 与 `--mpk-*` CSS 变量同步驱动 UI、Plotly 与 Three.js；内置 `zh-CN` / `en` 文案并支持 `registerLocale()` 扩展。
- **导出与命令式 Ref**：支持工具栏或 React 19 `ref` 一键导出 `PNG` / `SVG` 与视角/缩放复位。

## 为什么这个包值得单独存在

材料科学平台中的科学图表往往面临多套渲染库混用、数据解析逻辑散落在页面里、WebGL 上下文频繁重建与内存泄漏、样式与业务 UI 库强耦合等痛点。`matsci-plot-kit` 将这些能力收敛为清晰的工程边界：

- **完整的运行时生命周期**：原生 `Plotly.react` + `ResizeObserver` 宿主与常驻 Three.js `WebGLRenderer` 引擎，显式管理创建、更新、缩放与销毁。
- **针对性性能主路径**：`null` 分隔轨迹批处理、大数据自动 `scattergl`、迭代式极值扫描、原地单位/主题/筛选更新、四元共享内面去重。
- **严密的数据边界**：规范 TypeScript + JSON Schema Draft 2020-12 契约让图表组件高度纯化可测，上游异构格式统一收口在 `./adapters`。
- **宿主友好的扩展面**：色板、文案、图标、工具栏槽位全部开放覆写，长期以 npm 包形式演进升级。

## 安装

从 npm 安装，并按需安装你实际用到的渲染引擎 peer 依赖：

```bash
pnpm add @zetamat-ai/matsci-plot-kit
# 按需安装渲染引擎：
pnpm add plotly.js   # 用于 electronic、phonon、mechanical、optical、phase-diagram/2d
pnpm add three       # 用于 phase-diagram/3d 与 ThreeHost
```

Peer 依赖范围：

- `react >=19 <20`
- `react-dom >=19 <20`
- `plotly.js >=2.20.0 <5.0.0`（可选；或通过 `<MatsciPlotProvider plotly={Plotly} />` 注入 `plotly.js-dist-min`）
- `three >=0.152.0 <0.195.0`（可选）

在应用入口引入一次包内样式：

```ts
import '@zetamat-ai/matsci-plot-kit/style.css';
```

## 对外导出

推荐按子路径按需导入，以获得最精简的产物体积与引擎隔离效果：

| 子路径                                                 | 导出内容                                                                                                                                                                                                                                                                           | 所需引擎              |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `@zetamat-ai/matsci-plot-kit`                          | 根入口全量导出（`MatsciPlotProvider`、主题、i18n、全部图表与同步上下文）                                                                                                                                                                                                           | 可选                  |
| `@zetamat-ai/matsci-plot-kit/electronic`               | `BandStructureChart`、`DensityOfStatesChart`、`BandDosChart`、`EnergyRangeSyncProvider`                                                                                                                                                                                            | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phonon`                   | `PhononBandChart`、`PhononDosChart`、`PhononBandDosChart`、`EnergyRangeSyncProvider`                                                                                                                                                                                               | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/mechanical`               | `MechanicalPolarChart`、`YoungsModulusChart`、`PoissonsRatioChart`、`ShearModulusChart`、`MechanicalPolarGroup`、`MechanicalAngleSyncProvider`                                                                                                                                     | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/optical`                  | `AbsorptionSpectrumChart`、`OpticalAnisotropyChart`、`OpticalSpectrumGroup`、`OpticalSyncProvider`                                                                                                                                                                                 | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phase-diagram/2d`         | `BinaryPhaseDiagram`、`TernaryPhaseDiagram2D`、`PhaseDiagramSyncProvider`                                                                                                                                                                                                          | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phase-diagram/3d`         | `TernaryPhaseDiagram3D`、`QuaternaryPhaseDiagram3D`、`PhaseDiagram3DScene`、`PhaseDiagramSyncProvider`                                                                                                                                                                             | `three`               |
| `@zetamat-ai/matsci-plot-kit/phase-diagram`            | 懒加载统一分发器 `PhaseDiagram`（二元 2D / 三元 3D ↔ 2D 平面 / 四元 3D）                                                                                                                                                                                                           | `plotly.js` + `three` |
| `@zetamat-ai/matsci-plot-kit/adapters`                 | 纯转换适配器（`adaptBandStructure`、`adaptDensityOfStates`、`adaptPhononDispersion`、`adaptPhononDos`、`adaptMechanicalPolar`、`adaptOpticalSpectrum`、`adaptPhaseDiagramPlot`、`deriveMechanicalPolarFromStiffness2D`、`computeBinaryLowerConvexHull`、`energyEvToWavelengthNm`） | 无                    |
| `@zetamat-ai/matsci-plot-kit/schemas`                  | 规范 TypeScript 接口、运行时校验器、JSON Schema Draft 2020-12 生成器                                                                                                                                                                                                               | 无                    |
| `@zetamat-ai/matsci-plot-kit/plotly`                   | 底层原生 React 19 `PlotlyHost`、按需模块加载器与轨迹批处理工具                                                                                                                                                                                                                     | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/three`                    | 底层原生 React 19 `ThreeHost`、框架无关 `ThreeSceneEngine` 与 GPU 释放工具                                                                                                                                                                                                         | `three`               |
| `@zetamat-ai/matsci-plot-kit/core`                     | 零 React 依赖基础内核（主题 token、i18n、schema、Plotly 加载器、`ThreeSceneEngine`）                                                                                                                                                                                               | 可选                  |
| `@zetamat-ai/matsci-plot-kit/style.css`                | 包级作用域样式表（`:where(.mpk-theme, .mpk-root)`）                                                                                                                                                                                                                                | 无                    |
| `@zetamat-ai/matsci-plot-kit/llms.txt` 与 `./SKILL.md` | 随包提供的 AI Agent 接入指南与集成 Skill                                                                                                                                                                                                                                           | 无                    |
| `@zetamat-ai/matsci-plot-kit/schemas/*.schema.json`    | 机器可读 JSON Schema（`all`、`electronic`、`phonon`、`mechanical`、`optical`、`phase-diagram`）                                                                                                                                                                                    | 无                    |

## 快速开始

### 电子能带 + 态密度耦合联动图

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

### 统一相图组件（二元 / 三元 3D ↔ 2D / 四元 3D）与候选表双向联动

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

### 其他领域组合组件

```tsx
import { PhononBandDosChart } from '@zetamat-ai/matsci-plot-kit/phonon';
import { MechanicalPolarGroup } from '@zetamat-ai/matsci-plot-kit/mechanical';
import { OpticalSpectrumGroup } from '@zetamat-ai/matsci-plot-kit/optical';

// 声子色散 + DOS（支持 THz <-> cm⁻¹ 原地切换）
<PhononBandDosChart dispersion={phononDisp} dos={phononDos} defaultUnit="THz" height={420} />

// 二维力学极坐标三联图（支持直接传入二维刚度矩阵 C_ij 推导）
<MechanicalPolarGroup data={{ stiffnessTensor }} height={340} />

// 线性光学吸收与各向异性双图（同步 eV <-> nm 与 X 轴框选缩放）
<OpticalSpectrumGroup data={opticalData} defaultXUnit="ev" height={360} />
```

## 常用 Props 与同步上下文

### 布局与外壳

- `title` / `subtitle`：可选标题与副标题
- `height`：图表画布高度（像素数字或 CSS 长度）
- `bare`：去除标题栏与底栏，便于无缝嵌入自定义多图网格
- `bordered`（`ChartShell`）：按需开启卡片边框与阴影（默认为无边框平铺）
- `showControls`：控制是否展示内置交互工具栏（区间输入、单位切换、重置、导出、全屏）
- `toolbarSlot` / `headerExtra`：替换或扩展工具栏区域
- `icons`：局部覆写 `MatsciPlotIcons` 任意图标槽位
- `className` / `style`：宿主外层样式挂钩

### 渲染与性能

- `webglThreshold`：触发 Plotly 从 `scatter` 自动升级为 `scattergl` 的点数阈值（默认 `5000`）
- `plotly`：在 Provider 或组件级注入外部 Plotly 运行时（支持 `plotly.js-dist-min` 或自定义精简包）
- `showYAxisLabels`（`DensityOfStatesChart` / `PhononDosChart`）：当独立 DOS 紧贴左侧能带/声子图平铺时设为 `false`，消除中间重复坐标轴实现无缝齐平

### 跨布局同步 Provider

| 同步 Provider                 | 同步状态                                                                                                 | 适用组件                                                                                                                              |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `EnergyRangeSyncProvider`     | `yRange`、`hoverEnergy`、`frequencyUnit`（`THz` / `cm-1`）                                               | `BandStructureChart`、`DensityOfStatesChart`、`PhononBandChart`、`PhononDosChart`                                                     |
| `MechanicalAngleSyncProvider` | `hoveredAngle`、`pinnedAngle`（$\theta \in [0^\circ, 360^\circ)$）                                       | `MechanicalPolarChart`、`YoungsModulusChart`、`PoissonsRatioChart`、`ShearModulusChart`                                               |
| `OpticalSyncProvider`         | `xUnit`（`ev` / `nm`）、`xRange`、`hoverX`                                                               | `AbsorptionSpectrumChart`、`OpticalAnisotropyChart`                                                                                   |
| `PhaseDiagramSyncProvider`    | `selectedId`、`hoveredId`、`visibleStatuses`、`metastableThresholdMev`、`energyRange`、`ternaryViewMode` | `BinaryPhaseDiagram`、`TernaryPhaseDiagram2D`、`TernaryPhaseDiagram3D`、`QuaternaryPhaseDiagram3D`、`PhaseDiagram` 及宿主自定义候选表 |

## 规范数据契约与纯适配器

图表组件只接收强类型**规范数据 Schema**（开发环境下自动输出温和的格式校验提示），并随包导出完整的 **JSON Schema Draft 2020-12** 定义：

| 领域       | 规范 TypeScript 接口                                                              | 随包 JSON Schema                      | 纯数据适配器（`./adapters`）                                   |
| ---------- | --------------------------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------- |
| 电子结构   | `BandStructureData`、`DensityOfStatesData`                                        | `./schemas/electronic.schema.json`    | `adaptBandStructure`、`adaptDensityOfStates`                   |
| 声子性质   | `PhononDispersionData`、`PhononDosData`                                           | `./schemas/phonon.schema.json`        | `adaptPhononDispersion`、`adaptPhononDos`                      |
| 力学极坐标 | `MechanicalPolarData`、`MechanicalPolarSeries`                                    | `./schemas/mechanical.schema.json`    | `adaptMechanicalPolar`、`deriveMechanicalPolarFromStiffness2D` |
| 线性光学   | `OpticalSpectrumData`                                                             | `./schemas/optical.schema.json`       | `adaptOpticalSpectrum`、`energyEvToWavelengthNm`               |
| 相图       | `BinaryPhaseDiagramData`、`TernaryPhaseDiagramData`、`QuaternaryPhaseDiagramData` | `./schemas/phase-diagram.schema.json` | `adaptPhaseDiagramPlot`、`computeBinaryLowerConvexHull`        |

建议把后端接口 DTO、`pymatgen` 导出文件、CSV 表格及 $C_{ij}$ 刚度张量转换全部放在 `@zetamat-ai/matsci-plot-kit/adapters` 边界内完成，使图表组件本身保持纯粹、易测、不耦合任何具体后端方言。

## 组件与架构概览

### 1. React 图表与组合层

各领域图表组件（`src/charts/{electronic,phonon,mechanical,optical,phase-diagram}`）将纯构图函数或 3D 控制器封装在 `ChartShell` 内，统一处理受控/非受控状态、同步上下文联动与 React 19 `ref` 命令式句柄。

### 2. 同步上下文与全局配置层

`MatsciPlotProvider` 提供支持多层嵌套合并的语义主题 token、国际化文案与可选 Plotly 运行时注入；4 套相互独立的同步 Provider（`src/sync/*`）在跨布局联动时互不干扰。

### 3. 双引擎宿主层

- **`PlotlyHost`（`src/core/plotly/`）**：原生 React 19 封装，直接调用 `Plotly.react`、`Plotly.relayout`、`Plotly.Plots.resize` 与 `Plotly.purge`，内置按需模块加载（`plotly.js/lib/*`）与 `ResizeObserver` RAF 合并。
- **`ThreeSceneEngine` 与 `ThreeHost`（`src/core/three/`）**：框架无关的 Three.js 运行时，集中管理 `WebGLRenderer`、`PerspectiveCamera`、`OrbitControls`、按需渲染循环、视口/标签页不可见自动暂停、缓存视口尺寸、按需 PNG 截帧与严格 GPU 资源释放。

### 4. 纯构图函数与 3D 几何层

`electronicPlotBuilder.ts`、`phononPlotBuilder.ts`、`mechanicalPolarBuilder.ts`、`opticalPlotBuilder.ts`、`binaryPhasePlotBuilder.ts`、`ternary2dPlotBuilder.ts`、`3d/geometry.ts` 与 `3d/PhaseDiagram3DScene.ts` 均零 React 依赖，可在 Node 环境下毫秒级完成回归测试与性能基准测试。

### 5. 规范 Schema 与纯适配器层

零 React、零渲染引擎依赖的 `src/schemas/*` 与 `src/adapters/*` 提供类型定义、运行时校验器、JSON Schema 生成器及科学数据适配器。

## 核心运行链路

### Plotly 2D / 极坐标 / 三元平面主链路

1. 宿主通过 `@zetamat-ai/matsci-plot-kit/adapters` 将上游原始数据归一化（或直接传入规范 JSON）。
2. 图表组件在开发模式下校验 Schema，并通过 `useMemo` 生成纯 `traces`、`layout` 与所需 `modules`。
3. `PlotlyHost` 按需加载对应 Plotly 子模块（或复用宿主注入实例），调用 `Plotly.react` 完成绘制。
4. 容器尺寸变化经 `use-resize-observer` + `requestAnimationFrame` 合并后调用 `Plotly.Plots.resize`。
5. 单位切换（`eV ↔ nm`、`THz ↔ cm⁻¹`）、缩放与悬浮联动全部原地更新，不重挂载、不清空图例状态。
6. 卸载时调用 `Plotly.purge` 清理 DOM 与 WebGL 资源。

### Three.js 3D 相图主链路

1. `ThreeHost` 初始化常驻 `ThreeSceneEngine` 并挂载 `PhaseDiagram3DScene`。
2. `PhaseDiagram3DScene` 计算 3D 投影坐标、生成全局去重的凸包面/边线缓冲与 3 组按相态分桶的 `THREE.Points`（`other` / `metastable` / `stable`），并绑定射线拾取与左下角 XYZ 方向指示器。
3. 图例显隐切换以 $O(1)$ 修改 `pointsMesh.visible`；选中、悬浮、主题色板与能量区间更新全部**原地完成**，不销毁 WebGL 上下文，也不重置相机视角。
4. 仅在相机阻尼旋转、尺寸变化或脏标记触发时按需渲染；滚动离屏（`IntersectionObserver`）或切换标签页（`document.visibilitychange`）自动暂停。
5. 卸载时通过 `disposeThreeHierarchy` 完整释放所有场景自建几何体、材质与纹理（保护 `markSharedThreeResource` 共享纹理），并执行 `renderer.dispose()` 与 `forceContextLoss()`。

## 高性能设计与已实现优化

### 移除 `react-plotly.js`，直连原生 `Plotly.react`

彻底规避 React 19 版本冲突与冗余重绘；事件回调通过 ref 稳定化，区间输入框仅在回车或失焦时提交，杜绝逐字输入引发的全量重算。

### 同图例 `null` 分隔轨迹批处理

电子能带与声子色散中属于同一图例分组的几十至上百条分支会合并为 1–2 条由 `null` 分隔的轨迹，在保留高对称路径断点（`breakIndices`）的同时将数百个 SVG `<g>` 节点压减为单条轨迹。

### 大数据自动升级 `scattergl` 与迭代式极值扫描

当点数超过 `webglThreshold`（默认 5,000 点，如万点二元相图或高密度能带）时自动切换至 `scattergl` WebGL 渲染；所有极值扫描均使用迭代循环替代 `Math.min(...arr)` 展开，避免超大数组栈溢出。

### Three.js 常驻上下文与零每帧布局回流

相态筛选、主题更新与选中态切换均原地生效，绝不重建 `WebGLRenderer`；视口尺寸由 `ResizeObserver` 缓存（消除每帧 `getBoundingClientRect()` 回流），复用临时 `Vector3` 缓冲区消除每帧 GC 抖动。

### 四元相图共享内面全局去重

相邻四面体相兼容单元存在大量重合内部三角面与边线。`PhaseDiagram3DScene` 与 `buildQuaternaryHullBuffers` 在按主导元素分色着色的同时执行全局三角面与边线去重，大幅削减 GPU 顶点开销。

### 按需截帧导出 PNG 与严格 GPU 释放

导出 PNG 时仅在 `canvas.toDataURL()` 前触发一次同步 `renderNow()`，避免常驻 `preserveDrawingBuffer: true` 带来的帧缓冲额外开销；结合 `markSharedThreeResource` 与 `disposeThreeHierarchy` 确保 100% 释放非共享 GPU 资源。

### 已验证性能基准（`pnpm benchmark`）

基于生产态 Rolldown ESM 产物（`dist/*.js`）在 Node 22 实测：

| 压测场景                                       |    中位耗时 | 核心优化验证                                     |
| ---------------------------------------------- | ----------: | ------------------------------------------------ |
| 电子能带+DOS（100 条能带 × 200 k 点 + 1k DOS） | **0.45 ms** | 合并为 **2 条能带 trace**，自动 `scattergl=true` |
| 二元相图（10,000 点 + 单调链下凸包）           | **4.40 ms** | 自动升级 `scattergl=true`                        |
| 三元 3D 坐标投影（10,000 点）                  | **0.14 ms** | 循环内零堆对象分配                               |
| 四元凸包共享面去重（2,058 四面体单元）         | **7.17 ms** | 三角面 `8,232 → 4,410`（**-46.4%** GPU 三角面）  |
| Three.js 30 轮层级创建/释放审计                | **1.57 ms** | `30/30` 几何体/材质/纹理完整释放，`0` 共享泄漏   |

## 交互与展示能力

### 默认扁平平铺与轻量化交互图例

图表默认无外框阴影平铺呈现（需要卡片框可显式传入 `bordered`），联动多图在同屏下保持齐平、不显杂乱；相图状态筛选（稳定相 / 亚稳相 / 不稳定相）与能带自旋图例使用无厚重边框的轻量交互胶囊（`legend-chip`），隐藏时平滑淡化。

### 零依赖内置工具栏与图标自定义

全部工具栏图标（`resetView`、`download`、`fullscreen`、`exitFullscreen`、`edit`、`check`、`close`）均为内置内联 SVG，可通过 `icons?: Partial<MatsciPlotIcons>` 按槽位替换为任意 `ReactNode`，也可通过 `showControls={false}`、`toolbarSlot`、`headerExtra` 自由裁剪。

### 全屏模式

全屏切换基于固定定位浮层（支持 `Escape` 退出），不重建 Plotly 图表或 Three.js WebGL 上下文。

## 主题定制、样式系统与国际化

### 语义主题 Token 与 CSS 变量

组件库不内置强耦合的亮/暗主题切换逻辑，而是提供单一干净的 `DEFAULT_THEME` 与 `createMatsciPlotTheme()`。宿主可通过 `<MatsciPlotProvider theme={...} />`（支持多层嵌套合并）、单组件 `theme` 或 `--mpk-*` CSS 变量自由定制任意色板，一套语义 token 同步驱动 UI、Plotly 与 Three.js 场景：

```tsx
import { createMatsciPlotTheme, MatsciPlotProvider } from '@zetamat-ai/matsci-plot-kit';

const darkHostTheme = createMatsciPlotTheme({
  surface: '#0f172a',
  plotBackground: '#162033',
  ink: '#e2e8f0',
  inkMuted: '#94a3b8',
  border: 'rgba(148, 163, 184, 0.22)',
  primary: '#38bdf8',
  bandPrimary: '#38bdf8',
  phaseStable: '#38bdf8',
});

export function App({ children }: { children: React.ReactNode }) {
  return <MatsciPlotProvider theme={darkHostTheme}>{children}</MatsciPlotProvider>;
}
```

### 国际化

- 内置 `'zh-CN'` 与 `'en'` 双语词典（`<MatsciPlotProvider locale="zh-CN">`）。
- 支持 `registerLocale('ja', partialMessages)` 注册扩展语种，或通过组件级 `texts` 覆写任意文案。

## 导出能力

- **2D / 极坐标 / 三元平面（Plotly）**：通过工具栏或命令式 ref（`exportPng()` / `exportSvg()`）自定义分辨率与文件名导出。
- **3D 相图（Three.js）**：按需截帧（`exportPng()`），并自动将当前 3D 视图与清晰图例条合成导出。

## 宿主集成建议

- **优先使用领域子路径**：仅需 2D 图表时请直接导入 `@zetamat-ai/matsci-plot-kit/electronic` 或 `@zetamat-ai/matsci-plot-kit/phase-diagram/2d`，彻底避免打包 `three`。
- **复用宿主已有 Plotly 包**：若宿主已引入 `plotly.js-dist-min` 或自定义精简版 Plotly，在 `<MatsciPlotProvider plotly={Plotly} />` 统一注入即可，避免重复打包。
- **数据转换收口在 `./adapters`**：将后端接口 DTO、`pymatgen` JSON、CSV 或 $C_{ij}$ 张量在数据层转换为规范 Schema 再传入组件。
- **去重 Peer 依赖**：由宿主统一提供单一版本的 `react`、`react-dom`、`plotly.js` 与 `three`。

## AI Agent 友好资源

本仓库与 npm 包均内置面向 AI 编程助手的机器可读文档与 Schema：

- **精简 LLM 指南**：`@zetamat-ai/matsci-plot-kit/llms.txt` · https://zetamat-ai.github.io/matsci-plot-kit/llms.txt
- **单文件完整上下文**：https://zetamat-ai.github.io/matsci-plot-kit/llms-full.txt（自动从源码抽取 Props、Schema、同步上下文接口与完整 README）
- **消费侧 Agent Skill**：`@zetamat-ai/matsci-plot-kit/SKILL.md` · https://zetamat-ai.github.io/matsci-plot-kit/SKILL.md
- **JSON Schema Draft 2020-12 目录**：`@zetamat-ai/matsci-plot-kit/schemas/*.schema.json` · https://zetamat-ai.github.io/matsci-plot-kit/schemas/all.schema.json
- **版本更新 RSS**：https://zetamat-ai.github.io/matsci-plot-kit/rss.xml

## 开发命令

```bash
pnpm install
pnpm storybook        # 启动 Storybook 11 本地预览（端口 6008）
pnpm exec vp check    # Oxfmt 格式校验 + Oxlint
pnpm typecheck        # TypeScript 严格类型检查
pnpm test             # Vitest 5 单元与 Schema 契约测试
pnpm build            # Rolldown/tsdown ESM 构建 + .d.ts + CSS + 根级 AI 资产
pnpm check:isolation  # 全量传递式 ESM 引擎隔离审计
pnpm publint          # 校验 package.json 导出与打包产物
pnpm benchmark        # 万点级批处理/凸包与 30 轮 Three.js 资源释放压测
pnpm build-storybook  # 构建静态 Storybook 与 GitHub Pages AI 资产
pnpm check            # 一键执行 vp check + test + build + check:isolation
```

所有 Storybook 故事均使用内置离线样例数据，不依赖任何后端接口或鉴权 Token。

## 发布

常用发布命令：

```bash
pnpm release:prepare patch
pnpm release:prepare 0.2.0 --notes "描述本次发布变更"
pnpm release:publish:npm --dry-run
pnpm release:publish:mirror
```

- **GitHub Pages（Storybook + AI 资产）**：每次推送到 `main` 自动触发 [.github/workflows/deploy-storybook.yml](./.github/workflows/deploy-storybook.yml)，构建库产物与静态 Storybook（同步发布 `llms.txt`、`llms-full.txt`、`SKILL.md`、`rss.xml` 与 `schemas/*.schema.json`）并部署至 https://zetamat-ai.github.io/matsci-plot-kit/。
- **开源 npm 发布（`@zetamat-ai/matsci-plot-kit`）**：推荐通过 [.github/workflows/publish-npm.yml](./.github/workflows/publish-npm.yml) 自动完成 —— 推送与 `package.json` 版本一致的 tag（如 `v0.1.1`），或在 GitHub Actions 页面通过 `workflow_dispatch` 手动触发（支持 `dry_run` 与自定义 `tag`）。未配置 `NPM_TOKEN` 时自动使用 **npm Trusted Publishing（OIDC + `--provenance`）**，也支持配置 `NPM_TOKEN` 回退。
- **私有/镜像仓发布**：复制 [.env.publish.example](./.env.publish.example) 为 `.env.publish.local`（已 gitignore），配置 `MIRROR_REGISTRY` / `MIRROR_SCOPE` / `MIRROR_NPMRC` 后运行 `pnpm release:publish:mirror`。

## 参与贡献

非常欢迎社区的 **Star**、**Issue** 和 **Pull Request**！

详情请阅读 [中文贡献指南](./CONTRIBUTING.zh-CN.md)（[English Contributing Guide](./CONTRIBUTING.md)）与 [CHANGELOG.md](./CHANGELOG.md)。

**ZetaMat-AI** 开源材料科学组件生态：

- [`@zetamat-ai/matsci-crystal-viewer-kit`](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit) — 交互式 3D 晶体结构与声子动画查看器
- [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit) — 元素周期表与材料检索组件

## 开源协议

本项目基于 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)（`LicenseRef-MITNC-1.0`）发布 © ZetaMat-AI contributors。
