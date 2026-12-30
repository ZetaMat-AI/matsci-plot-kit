<img src="https://raw.githubusercontent.com/ZetaMat-AI/matsci-plot-kit/main/docs/assets/logo.svg" width="52" height="52" align="left" alt="@zetamat-ai/matsci-plot-kit logo" />

# @zetamat-ai/matsci-plot-kit

[简体中文](./README.zh-CN.md) · [English](./README.md)

[![npm](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-plot-kit?style=flat-square)](https://www.npmjs.com/package/@zetamat-ai/matsci-plot-kit)
[![Storybook](https://img.shields.io/badge/Storybook-Live%20Demo-ff4785?style=flat-square)](https://zetamat-ai.github.io/matsci-plot-kit/)
[![CI](https://img.shields.io/github/actions/workflow/status/ZetaMat-AI/matsci-plot-kit/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/ZetaMat-AI/matsci-plot-kit/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-MITNC--1.0-dc2626?style=flat-square)](./LICENSE)

基于 **Plotly.js + Three.js** 双引擎子路径严格隔离的 **React 19** 材料科学图表库，覆盖电子能带/态密度、声子色散、二维力学极坐标各向异性、线性光学光谱以及二元/三元/四元相图。

- **在线 Storybook 演示**：https://zetamat-ai.github.io/matsci-plot-kit/ · **AI 索引**：[llms.txt](https://zetamat-ai.github.io/matsci-plot-kit/llms.txt) · [SKILL.md](https://zetamat-ai.github.io/matsci-plot-kit/SKILL.md) · [all.schema.json](https://zetamat-ai.github.io/matsci-plot-kit/schemas/all.schema.json)

![三元 3D 相图与候选材料表联动](./src/stories/assets/phase-diagram-ternary-synced.png)

## 核心特性

- **按子路径严格隔离渲染引擎**：2D 图表子路径不引入 `three`，3D 相图子路径不引入 `plotly.js`，`/core`、`/schemas` 与 `/adapters` 保持零 React 依赖。
- **跨图状态联动与纯数据适配器**：内置能量轴缩放/游标、单位切换（`eV` ↔ `nm`、`THz` ↔ `cm-1`）、极角与相图候选点联动 Context，`/adapters` 原生转换 `pymatgen`、CSV 与 $C_{ij}$ 弹性张量。
- **高密度 WebGL 与统一主题国际化**：自动升级 `scattergl`、四元凸包三角面去重、统一 `--mpk-*` 样式变量（内置中英双语）及 `PNG`/`SVG` 导出。

## 安装

```bash
pnpm add @zetamat-ai/matsci-plot-kit
pnpm add plotly.js   # 按需：使用 2D / 极坐标 / 2D 相图时安装
pnpm add three       # 按需：使用 3D 三元 / 四元相图时安装
```

Peer 依赖：`react >=19 <20`、`react-dom >=19 <20`，可选 `plotly.js >=2.20.0 <5.0.0`、可选 `three >=0.152.0 <0.195.0`。

## 快速上手

```tsx
import { MatsciPlotProvider } from '@zetamat-ai/matsci-plot-kit';
import { adaptBandStructure, adaptDensityOfStates } from '@zetamat-ai/matsci-plot-kit/adapters';
import { BandDosChart } from '@zetamat-ai/matsci-plot-kit/electronic';
import '@zetamat-ai/matsci-plot-kit/style.css';

export function ElectronicPanel({ rawBand, rawDos }: { rawBand: unknown; rawDos: unknown }) {
  return (
    <MatsciPlotProvider locale="zh-CN">
      <BandDosChart
        band={adaptBandStructure(rawBand)}
        dos={adaptDensityOfStates(rawDos)}
        height={420}
      />
    </MatsciPlotProvider>
  );
}
```

## 子路径导出

| 子路径                                                        | 核心导出                                                                                                      | 所需 Peer             |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------- |
| `@zetamat-ai/matsci-plot-kit/electronic` · `/phonon`          | `BandDosChart`、`BandStructureChart`、`DensityOfStatesChart`、`PhononBandDosChart`、`EnergyRangeSyncProvider` | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/mechanical` · `/optical`         | `MechanicalPolarGroup`、`OpticalSpectrumGroup` 及极角/光谱联动 Provider                                       | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phase-diagram`（`/2d`、`/3d`）   | `PhaseDiagram`、`BinaryPhaseDiagram`、`TernaryPhaseDiagram3D`、`QuaternaryPhaseDiagram3D`                     | `plotly.js` / `three` |
| `@zetamat-ai/matsci-plot-kit/adapters` · `/schemas` · `/core` | 上游数据转换器、JSON Schema Draft 2020-12 校验器与零 React 核心层                                             | 无                    |
| `@zetamat-ai/matsci-plot-kit/style.css`                       | `:where(.mpk-theme, .mpk-root)` 作用域样式表                                                                  | 无                    |

架构与性能优化细则详见 [docs/architecture-spec.md](./docs/architecture-spec.md)。

## ZetaMat-AI MatSci 开源矩阵与协议

- [`@zetamat-ai/matsci-crystal-viewer-kit`](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit) — 3D 晶体结构与声子动画查看器
- [`@zetamat-ai/matsci-hypergraph-kit`](https://github.com/ZetaMat-AI/matsci-hypergraph-kit) — WebGL2 材料知识图谱与超图组件库
- [`@zetamat-ai/matsci-device-viewer-kit`](https://github.com/ZetaMat-AI/matsci-device-viewer-kit) — 3D 多层薄膜与光电器件叠层结构查看器
- [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit) — 交互式元素周期表与材料搜索栏

详见 [贡献指南](./CONTRIBUTING.zh-CN.md) 与 [CHANGELOG.md](./CHANGELOG.md)。基于 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) 开源。
