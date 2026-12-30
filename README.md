<img src="https://raw.githubusercontent.com/ZetaMat-AI/matsci-plot-kit/main/docs/assets/logo.svg" width="52" height="52" align="left" alt="@zetamat-ai/matsci-plot-kit logo" />

# @zetamat-ai/matsci-plot-kit

[English](./README.md) · [简体中文](./README.zh-CN.md)

[![npm](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-plot-kit?style=flat-square)](https://www.npmjs.com/package/@zetamat-ai/matsci-plot-kit)
[![Storybook](https://img.shields.io/badge/Storybook-Live%20Demo-ff4785?style=flat-square)](https://zetamat-ai.github.io/matsci-plot-kit/)
[![CI](https://img.shields.io/github/actions/workflow/status/ZetaMat-AI/matsci-plot-kit/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/ZetaMat-AI/matsci-plot-kit/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-MITNC--1.0-dc2626?style=flat-square)](./LICENSE)

High-performance **React 19** scientific plotting toolkit for materials science with strict **Plotly.js + Three.js** subpath isolation — covering electronic band/DOS, phonon dispersion, 2D mechanical polar anisotropy, optical spectra, and 2D/3D phase diagrams.

- **Live Storybook Demo**: https://zetamat-ai.github.io/matsci-plot-kit/ · **AI Agents**: [llms.txt](https://zetamat-ai.github.io/matsci-plot-kit/llms.txt) · [SKILL.md](https://zetamat-ai.github.io/matsci-plot-kit/SKILL.md) · [all.schema.json](https://zetamat-ai.github.io/matsci-plot-kit/schemas/all.schema.json)

![Interactive 3D Ternary Phase Diagram with Synchronized Candidate Selection](./src/stories/assets/phase-diagram-ternary-synced.png)

## Highlights

- **Engine-Isolated Subpaths**: 2D subpaths (`/electronic`, `/phonon`, `/mechanical`, `/optical`, `/phase-diagram/2d`) never pull `three`; 3D subpaths (`/phase-diagram/3d`) never pull `plotly.js`; `/core`, `/schemas`, and `/adapters` have zero React dependency.
- **Cross-Chart Sync & Pure Adapters**: Link zoom, energy cursors, units (`eV` ↔ `nm`, `THz` ↔ `cm-1`), polar angles, and hull candidate tables via sync providers, with `pymatgen`/CSV/$C_{ij}$ converters in `/adapters`.
- **High-Density WebGL & Scoped Theming**: Automatic `scattergl` promotion, deduplicated 3D tetrahedral hulls, `--mpk-*` CSS tokens (`en` / `zh-CN`), and `PNG`/`SVG` export.

## Installation

```bash
pnpm add @zetamat-ai/matsci-plot-kit
pnpm add plotly.js   # Only if using 2D / polar / ternary-2D charts
pnpm add three       # Only if using 3D ternary / quaternary phase diagrams
```

Peer dependencies: `react >=19 <20`, `react-dom >=19 <20`, optional `plotly.js >=2.20.0 <5.0.0`, optional `three >=0.152.0 <0.195.0`.

## Quick Start

```tsx
import { MatsciPlotProvider } from '@zetamat-ai/matsci-plot-kit';
import { adaptBandStructure, adaptDensityOfStates } from '@zetamat-ai/matsci-plot-kit/adapters';
import { BandDosChart } from '@zetamat-ai/matsci-plot-kit/electronic';
import '@zetamat-ai/matsci-plot-kit/style.css';

export function ElectronicPanel({ rawBand, rawDos }: { rawBand: unknown; rawDos: unknown }) {
  return (
    <MatsciPlotProvider locale="en">
      <BandDosChart
        band={adaptBandStructure(rawBand)}
        dos={adaptDensityOfStates(rawDos)}
        height={420}
      />
    </MatsciPlotProvider>
  );
}
```

## Subpath Exports

| Subpath                                                       | Main Exports                                                                                                          | Peer                  |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `@zetamat-ai/matsci-plot-kit/electronic` · `/phonon`          | `BandDosChart`, `BandStructureChart`, `DensityOfStatesChart`, `PhononBandDosChart`, `EnergyRangeSyncProvider`         | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/mechanical` · `/optical`         | `MechanicalPolarGroup`, `OpticalSpectrumGroup`, angle & unit sync providers                                           | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phase-diagram` (`/2d`, `/3d`)    | `PhaseDiagram`, `BinaryPhaseDiagram`, `TernaryPhaseDiagram3D`, `QuaternaryPhaseDiagram3D`, `PhaseDiagramSyncProvider` | `plotly.js` / `three` |
| `@zetamat-ai/matsci-plot-kit/adapters` · `/schemas` · `/core` | Raw data adapters, JSON Schema Draft 2020-12 validators, zero-React core                                              | None                  |
| `@zetamat-ai/matsci-plot-kit/style.css`                       | Scoped stylesheet (`:where(.mpk-theme, .mpk-root)`)                                                                   | None                  |

Full architecture details live in [docs/architecture-spec.md](./docs/architecture-spec.md).

## ZetaMat-AI MatSci Ecosystem & License

- [`@zetamat-ai/matsci-crystal-viewer-kit`](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit) — 3D crystal structure & phonon animation viewer
- [`@zetamat-ai/matsci-hypergraph-kit`](https://github.com/ZetaMat-AI/matsci-hypergraph-kit) — WebGL2 materials knowledge hypergraph viewer
- [`@zetamat-ai/matsci-device-viewer-kit`](https://github.com/ZetaMat-AI/matsci-device-viewer-kit) — 3D layered thin-film & optoelectronic device stack viewer
- [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit) — Interactive periodic table & materials search bar

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [CHANGELOG.md](./CHANGELOG.md). Licensed under [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE).
