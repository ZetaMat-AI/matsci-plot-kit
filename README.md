# `@zetamat-ai/matsci-viz-kit`

High-performance React 19 scientific visualization toolkit for materials science built on **Plotly.js** and **Three.js**, powered by **Vite+ (Vite 8 + Rolldown + Oxc + Vitest 5)**.

> Read in Chinese: [README.zh-CN.md](./README.zh-CN.md) | Architecture Spec: [docs/architecture-spec.md](./docs/architecture-spec.md)

## Highlights

- **Dual-Engine, Strictly Isolated Subpaths**: Plotly.js (`scatter`, `scattergl`, `scatterpolar`, `scatterternary`) for 2D/polar/ternary plots and Three.js for 3D multicomponent phase diagrams. Importing any 2D subpath never loads `three`; importing any 3D subpath never loads `plotly.js`; importing `core`, `schemas`, or `adapters` never loads `react`.
- **Wide Peer Compatibility**: React 19 (`>=19 <20`), optional `plotly.js` (`>=2.20.0 <5.0.0`, or inject `plotly.js-dist-min` via Provider), optional `three` (`>=0.152.0 <0.195.0`). Zero `react-plotly.js`, Recharts, AntD, or Tailwind dependency.
- **Built-in i18n & Customizable Theming**: `<MatsciVizProvider locale="en" | "zh-CN" theme={partialTokens}>` drives scoped CSS variables (`--mvk-*`), Plotly layouts, and Three.js canvases from one customizable semantic token palette (no opinionated light/dark presets forced on hosts).
- **Standalone & Linked Composability**: Ready-to-use Sync Context Providers (`EnergyRangeSyncProvider`, `OpticalSyncProvider`, `MechanicalAngleSyncProvider`, `PhaseDiagramSyncProvider`) + composite charts + controlled props.
- **Performance First**: Direct `Plotly.react` + `ResizeObserver` coalescing, `null`-separated trace batching, automatic `scattergl` WebGL fallback, persistent Three.js WebGL contexts with on-demand rendering, visibility auto-pause, deduplicated quaternary hull buffers, on-demand PNG export (no permanent `preserveDrawingBuffer`), and strict GPU disposal.
- **AI-Agent Friendly**: Packaged `llms.txt`, consumer `SKILL.md`, and per-domain JSON Schema Draft 2020-12 files (`./schemas/*.schema.json`).

## Component Catalog & Subpath Exports

| Subpath                                       | Components / Utilities                                                                                                                                                                                                                   | Engine Peer           |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `@zetamat-ai/matsci-viz-kit/electronic`       | `BandStructureChart`, `DensityOfStatesChart`, `BandDosChart`, `EnergyRangeSyncProvider`                                                                                                                                                  | `plotly.js`           |
| `@zetamat-ai/matsci-viz-kit/phonon`           | `PhononBandChart`, `PhononDosChart`, `PhononBandDosChart`, `EnergyRangeSyncProvider`                                                                                                                                                     | `plotly.js`           |
| `@zetamat-ai/matsci-viz-kit/mechanical`       | `MechanicalPolarChart`, `YoungsModulusChart`, `PoissonsRatioChart`, `ShearModulusChart`, `MechanicalPolarGroup`, `MechanicalAngleSyncProvider`                                                                                           | `plotly.js`           |
| `@zetamat-ai/matsci-viz-kit/optical`          | `AbsorptionSpectrumChart`, `OpticalAnisotropyChart`, `OpticalSpectrumGroup`, `OpticalSyncProvider`                                                                                                                                       | `plotly.js`           |
| `@zetamat-ai/matsci-viz-kit/phase-diagram/2d` | `BinaryPhaseDiagram`, `TernaryPhaseDiagram2D`, `PhaseDiagramSyncProvider`                                                                                                                                                                | `plotly.js`           |
| `@zetamat-ai/matsci-viz-kit/phase-diagram/3d` | `TernaryPhaseDiagram3D`, `QuaternaryPhaseDiagram3D`, `PhaseDiagram3DScene`, `PhaseDiagramSyncProvider`                                                                                                                                   | `three`               |
| `@zetamat-ai/matsci-viz-kit/phase-diagram`    | Unified lazy-loaded `PhaseDiagram` (Binary 2D, Ternary 3D ↔ 2D Flat, Quaternary 3D)                                                                                                                                                      | `plotly.js` + `three` |
| `@zetamat-ai/matsci-viz-kit/adapters`         | `adaptBandStructure`, `adaptDensityOfStates`, `adaptPhononDispersion`, `adaptPhononDos`, `adaptMechanicalPolar`, `adaptOpticalSpectrum`, `adaptPhaseDiagramPlot`, `deriveMechanicalPolarFromStiffness2D`, `computeBinaryLowerConvexHull` | None                  |
| `@zetamat-ai/matsci-viz-kit/schemas`          | Canonical TypeScript interfaces, runtime validators, JSON Schema Draft 2020-12 builders                                                                                                                                                  | None                  |
| `@zetamat-ai/matsci-viz-kit/plotly`           | Low-level React 19 `PlotlyHost` + modular loader & batching helpers                                                                                                                                                                      | `plotly.js`           |
| `@zetamat-ai/matsci-viz-kit/three`            | Low-level React 19 `ThreeHost` + framework-agnostic `ThreeSceneEngine` & disposal utils                                                                                                                                                  | `three`               |
| `@zetamat-ai/matsci-viz-kit/core`             | Framework-agnostic theme tokens, i18n, schemas, Plotly loader, `ThreeSceneEngine` (zero React)                                                                                                                                           | Optional              |

## Installation

```bash
pnpm add @zetamat-ai/matsci-viz-kit
# Install only the peer engine(s) you need:
pnpm add plotly.js
pnpm add three
```

Import the scoped stylesheet once in your app:

```tsx
import '@zetamat-ai/matsci-viz-kit/style.css';
```

## Quick Start

### 1. Coupled Electronic Band Structure + DOS

```tsx
import { MatsciVizProvider } from '@zetamat-ai/matsci-viz-kit';
import { adaptBandStructure, adaptDensityOfStates } from '@zetamat-ai/matsci-viz-kit/adapters';
import { BandDosChart } from '@zetamat-ai/matsci-viz-kit/electronic';
import '@zetamat-ai/matsci-viz-kit/style.css';

export function ElectronicPanel({ rawBand, rawDos }: { rawBand: unknown; rawDos: unknown }) {
  const band = adaptBandStructure(rawBand);
  const dos = adaptDensityOfStates(rawDos);

  return (
    <MatsciVizProvider locale="en" theme={{ primary: '#0f766e', bandPrimary: '#0f766e' }}>
      <BandDosChart band={band} dos={dos} height={420} />
    </MatsciVizProvider>
  );
}
```

### 2. Unified Phase Diagram (Binary / Ternary 3D ↔ 2D / Quaternary 3D) with Synced Selection

```tsx
import { adaptPhaseDiagramPlot } from '@zetamat-ai/matsci-viz-kit/adapters';
import { PhaseDiagram, PhaseDiagramSyncProvider } from '@zetamat-ai/matsci-viz-kit/phase-diagram';

export function HullViewer({ apiPayload }: { apiPayload: unknown }) {
  const data = adaptPhaseDiagramPlot(apiPayload);

  return (
    <PhaseDiagramSyncProvider defaultTernaryViewMode="3d" defaultMetastableThresholdMev={50}>
      <PhaseDiagram data={data} height={480} />
    </PhaseDiagramSyncProvider>
  );
}
```

## Development & Verification

```bash
pnpm install
pnpm check            # Oxfmt + Oxlint + Vitest 5 + vp pack + agent assets + engine isolation
pnpm typecheck        # TypeScript strict check
pnpm benchmark        # High-density geometry/trace batching & 30-round Three.js disposal benchmark
pnpm storybook        # Storybook 11 dev server (EN/中文 toolbar & custom theme demo)
pnpm build-storybook  # Static Storybook + site agent assets (llms.txt, llms-full.txt, schemas, rss.xml)
```
