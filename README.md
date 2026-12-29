# @zetamat-ai/matsci-plot-kit

[English](./README.md) | [中文](./README.zh-CN.md)

[![npm version](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-plot-kit.svg)](https://www.npmjs.com/package/@zetamat-ai/matsci-plot-kit)
[![Live Demo](https://img.shields.io/badge/Storybook-Live%20Demo-ff4785.svg)](https://zetamat-ai.github.io/matsci-plot-kit/)
[![CI](https://github.com/ZetaMat-AI/matsci-plot-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/ZetaMat-AI/matsci-plot-kit/actions/workflows/ci.yml)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)

High-performance **React 19** scientific visualization toolkit for materials science built on a strictly engine-isolated **Plotly.js + Three.js** architecture. Covers electronic band/DOS, phonon dispersion/DOS, 2D mechanical polar anisotropy, linear optical spectra, and binary/ternary/quaternary phase diagrams.

- **Interactive Storybook Demo**: https://zetamat-ai.github.io/matsci-plot-kit/
- **For AI Agents**: [llms.txt](https://zetamat-ai.github.io/matsci-plot-kit/llms.txt) · [llms-full.txt](https://zetamat-ai.github.io/matsci-plot-kit/llms-full.txt) · [SKILL.md](https://zetamat-ai.github.io/matsci-plot-kit/SKILL.md) · [all.schema.json](https://zetamat-ai.github.io/matsci-plot-kit/schemas/all.schema.json) · [rss.xml](https://zetamat-ai.github.io/matsci-plot-kit/rss.xml)

![Interactive 3D Ternary Phase Diagram with Synchronized Candidate Selection](./src/stories/assets/phase-diagram-ternary-synced.png)

<table>
  <tr>
    <td width="50%">
      <img src="./src/stories/assets/band-dos-showcase.png" alt="Coupled Electronic Band Structure and Density of States" />
      <br /><sub><b>Electronic Band Structure + DOS</b> (single-canvas pixel-aligned)</sub>
    </td>
    <td width="50%">
      <img src="./src/stories/assets/phase-diagram-quaternary-3d.png" alt="3D Quaternary Phase Diagram Tetrahedron" />
      <br /><sub><b>Quaternary 3D Phase Diagram</b> (Three.js multi-color tetrahedral hull)</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="./src/stories/assets/mechanical-polar-showcase.png" alt="Synced 2D Mechanical Polar Anisotropy Group" />
      <br /><sub><b>2D Mechanical Polar Anisotropy</b> (Young's, auxetic Poisson's, Shear)</sub>
    </td>
    <td width="50%">
      <img src="./src/stories/assets/optical-spectrum-showcase.png" alt="Synced Linear Optical Absorption and Anisotropy" />
      <br /><sub><b>Linear Optical Spectra</b> (in-place eV ↔ nm switching & synced zoom)</sub>
    </td>
  </tr>
</table>

## Features

- **Strictly Isolated Dual-Engine Architecture**: Native React 19 `PlotlyHost` (2D/polar/ternary-2D) and `ThreeHost` (3D multicomponent phase diagrams) — 2D subpaths never load `three`, 3D subpaths never load `plotly.js`, and `core`/`schemas`/`adapters` have zero React dependency.
- **Zero Heavy UI Dependencies**: No `react-plotly.js`, Recharts, AntD, Tailwind, or `lucide-react`. Built-in controls use `@base-ui/react`, inline SVGs, and scoped CSS (`:where(.mpk-theme, .mpk-root)`).
- **Standalone & Cross-Layout Sync**: Use charts individually, as pre-aligned composites, or linked across custom page layouts via four lightweight React sync contexts (zoom, hover crosshairs, units, angles, candidate selection).
- **Canonical Schemas & Pure Adapters**: Strictly typed contracts with dev-mode validators and JSON Schema Draft 2020-12 exports; raw `pymatgen`, CSV, $C_{ij}$ stiffness tensor, and backend DTO conversions live cleanly in `./adapters`.
- **Flat-by-Default Theming & i18n**: Single customizable `DEFAULT_THEME` + `--mpk-*` CSS variables synchronizing UI controls, Plotly layouts, and Three.js canvases; built-in `en` / `zh-CN` locales + `registerLocale()`.
- **Publication-Ready Export & High-Density Performance**: `null`-gap trace batching, automatic `scattergl` WebGL promotion, deduplicated 3D hulls, deterministic GPU disposal, and toolbar/ref `PNG`/`SVG` export.

## Installation

Install the toolkit together with only the rendering peer engine(s) your app needs:

```bash
pnpm add @zetamat-ai/matsci-plot-kit
pnpm add plotly.js   # Needed for electronic, phonon, mechanical, optical, phase-diagram/2d
pnpm add three       # Needed for phase-diagram/3d and ThreeHost
```

Peer dependencies: `react >=19 <20`, `react-dom >=19 <20`, optional `plotly.js >=2.20.0 <5.0.0` (or inject `plotly.js-dist-min` via `<MatsciPlotProvider plotly={Plotly} />`), optional `three >=0.152.0 <0.195.0`.

Import the scoped stylesheet once in your app entry:

```ts
import '@zetamat-ai/matsci-plot-kit/style.css';
```

## Quick Start

### Coupled Electronic Band Structure + DOS

```tsx
import { MatsciPlotProvider } from '@zetamat-ai/matsci-plot-kit';
import { adaptBandStructure, adaptDensityOfStates } from '@zetamat-ai/matsci-plot-kit/adapters';
import { BandDosChart } from '@zetamat-ai/matsci-plot-kit/electronic';
import '@zetamat-ai/matsci-plot-kit/style.css';

export function ElectronicPanel({ rawBand, rawDos }: { rawBand: unknown; rawDos: unknown }) {
  return (
    <MatsciPlotProvider locale="en" theme={{ primary: '#0f766e', bandPrimary: '#0f766e' }}>
      <BandDosChart
        band={adaptBandStructure(rawBand)}
        dos={adaptDensityOfStates(rawDos)}
        height={420}
      />
    </MatsciPlotProvider>
  );
}
```

### Unified Phase Diagram with Synced Host Table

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

### Other Domain Composites

```tsx
import { PhononBandDosChart } from '@zetamat-ai/matsci-plot-kit/phonon';
import { MechanicalPolarGroup } from '@zetamat-ai/matsci-plot-kit/mechanical';
import { OpticalSpectrumGroup } from '@zetamat-ai/matsci-plot-kit/optical';

<PhononBandDosChart dispersion={phononDisp} dos={phononDos} defaultUnit="THz" height={420} />
<MechanicalPolarGroup data={{ stiffnessTensor }} height={340} />
<OpticalSpectrumGroup data={opticalData} defaultXUnit="ev" height={360} />
```

## Subpath Exports

Prefer granular subpaths so unused engines are never bundled:

| Subpath                                         | Main Exports                                                                                                                                                                                                                             | Peer Engine           |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `@zetamat-ai/matsci-plot-kit`                   | `MatsciPlotProvider`, theme/i18n utilities, all charts & sync providers                                                                                                                                                                  | Optional              |
| `@zetamat-ai/matsci-plot-kit/electronic`        | `BandStructureChart`, `DensityOfStatesChart`, `BandDosChart`, `EnergyRangeSyncProvider`                                                                                                                                                  | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phonon`            | `PhononBandChart`, `PhononDosChart`, `PhononBandDosChart`, `EnergyRangeSyncProvider`                                                                                                                                                     | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/mechanical`        | `MechanicalPolarChart`, `YoungsModulusChart`, `PoissonsRatioChart`, `ShearModulusChart`, `MechanicalPolarGroup`, `MechanicalAngleSyncProvider`                                                                                           | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/optical`           | `AbsorptionSpectrumChart`, `OpticalAnisotropyChart`, `OpticalSpectrumGroup`, `OpticalSyncProvider`                                                                                                                                       | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phase-diagram/2d`  | `BinaryPhaseDiagram`, `TernaryPhaseDiagram2D`, `PhaseDiagramSyncProvider`                                                                                                                                                                | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phase-diagram/3d`  | `TernaryPhaseDiagram3D`, `QuaternaryPhaseDiagram3D`, `PhaseDiagram3DScene`, `PhaseDiagramSyncProvider`                                                                                                                                   | `three`               |
| `@zetamat-ai/matsci-plot-kit/phase-diagram`     | Unified lazy-loaded `PhaseDiagram` (Binary 2D, Ternary 3D ↔ 2D Flat, Quaternary 3D)                                                                                                                                                      | `plotly.js` + `three` |
| `@zetamat-ai/matsci-plot-kit/adapters`          | `adaptBandStructure`, `adaptDensityOfStates`, `adaptPhononDispersion`, `adaptPhononDos`, `adaptMechanicalPolar`, `adaptOpticalSpectrum`, `adaptPhaseDiagramPlot`, `deriveMechanicalPolarFromStiffness2D`, `computeBinaryLowerConvexHull` | None                  |
| `@zetamat-ai/matsci-plot-kit/schemas`           | Canonical TypeScript types, runtime validators, JSON Schema Draft 2020-12 builders                                                                                                                                                       | None                  |
| `@zetamat-ai/matsci-plot-kit/plotly` · `/three` | Low-level `PlotlyHost`, `ThreeHost`, `ThreeSceneEngine`, disposal & batching utilities                                                                                                                                                   | Respective engine     |
| `@zetamat-ai/matsci-plot-kit/core`              | Framework-agnostic themes, i18n, schemas, Plotly loader, `ThreeSceneEngine` (zero React)                                                                                                                                                 | Optional              |
| `@zetamat-ai/matsci-plot-kit/style.css`         | Scoped package stylesheet (`:where(.mpk-theme, .mpk-root)`)                                                                                                                                                                              | None                  |

## Sync Providers & Common Props

| Provider                      | Synchronized State                                                                                       | Target Components                                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `EnergyRangeSyncProvider`     | `yRange`, `hoverEnergy`, `frequencyUnit` (`THz` / `cm-1`)                                                | `BandStructureChart`, `DensityOfStatesChart`, `BandDosChart`, `PhononBandChart`, `PhononDosChart`, `PhononBandDosChart` |
| `MechanicalAngleSyncProvider` | `activeAngle`, `pinnedAngle` ($\theta \in [0^\circ, 360^\circ)$)                                         | `MechanicalPolarChart`, `YoungsModulusChart`, `PoissonsRatioChart`, `ShearModulusChart`                                 |
| `OpticalSyncProvider`         | `xUnit` (`ev` / `nm`), `xRange`, `hoverX`                                                                | `AbsorptionSpectrumChart`, `OpticalAnisotropyChart`                                                                     |
| `PhaseDiagramSyncProvider`    | `selectedId`, `hoveredId`, `visibleStatuses`, `metastableThresholdMev`, `energyRange`, `ternaryViewMode` | `BinaryPhaseDiagram`, `TernaryPhaseDiagram2D`, `TernaryPhaseDiagram3D`, `QuaternaryPhaseDiagram3D`, `PhaseDiagram`      |

Key shared props across charts: `title`, `subtitle`, `height`, `bare` (strip chrome), `bordered` (opt-in card frame), `showControls`, `toolbarSlot`, `headerExtra`, `icons` (`Partial<MatsciPlotIcons>`), `webglThreshold` (default `5000`), `plotly`, `locale`, `theme`, `texts`, and React 19 `ref` handles (`exportPng`, `exportSvg`, `resetZoom` / `resetCamera`).

## Theming & i18n

Pass any partial `MatsciPlotThemeTokens` to `<MatsciPlotProvider theme={...} />` (or per component) and/or override `--mpk-*` CSS variables under `.mpk-theme` / `.mpk-root` — UI controls, Plotly layouts, and Three.js canvases stay synchronized:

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

Built-in locales: `'en'` and `'zh-CN'`. Register additional locales globally via `registerLocale('ja', partialMessages)` or override strings per component via `texts`.

## Benchmarks & Architecture

Measured against production Rolldown ESM bundles (`pnpm benchmark`, Node 22):

| Benchmark Scenario                                      | Median Latency | Verification                                          |
| ------------------------------------------------------- | -------------: | ----------------------------------------------------- |
| Electronic Band+DOS (100 bands × 200 k-pts + 1k DOS)    |    **0.45 ms** | Collapsed to **2 band traces**, auto `scattergl=true` |
| Binary Phase Diagram (10,000 pts + monotone-chain hull) |    **4.40 ms** | Auto `scattergl=true`                                 |
| Ternary 3D Coordinate Projection (10,000 pts)           |    **0.14 ms** | Zero per-point heap allocation                        |
| Quaternary Hull Deduplication (2,058 tetrahedral cells) |    **7.17 ms** | Triangles `8,232 → 4,410` (**-46.4%** GPU triangles)  |
| Three.js 30-Round Hierarchy Dispose Audit               |    **1.57 ms** | `30/30` geo/mat/tex disposed, `0` shared leaks        |

For detailed dual-engine architecture, runtime data flow, and performance mandates, see [docs/architecture-spec.md](./docs/architecture-spec.md) and the bundled JSON Schemas (`@zetamat-ai/matsci-plot-kit/schemas/*.schema.json`).

## Development & Release

```bash
pnpm install
pnpm storybook        # Storybook 11 dev server (offline fixtures, port 6008)
pnpm check            # vp check (Oxfmt + Oxlint) + Vitest 5 + build + engine isolation check
pnpm typecheck        # TypeScript strict check
pnpm publint          # Package exports & tarball validation
pnpm benchmark        # High-density & Three.js lifecycle benchmark
```

Releases are prepared via `pnpm release:prepare <patch|minor|major|version>` and published automatically to npm via [.github/workflows/publish-npm.yml](./.github/workflows/publish-npm.yml) on `v<version>` tag push (supports npm Trusted Publishing OIDC with `--provenance` and private mirror publishing via `.env.publish.example`).

## Ecosystem, Contributing & License

Companion open-source packages under **ZetaMat-AI**:

- [`@zetamat-ai/matsci-crystal-viewer-kit`](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit) — Interactive 3D crystal structure & phonon animation viewer
- [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit) — Periodic table & materials search controls

Stars, Issues, and PRs are always welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md) ([中文](./CONTRIBUTING.zh-CN.md)) and [CHANGELOG.md](./CHANGELOG.md).

Licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) (`LicenseRef-MITNC-1.0`) © ZetaMat-AI contributors.
