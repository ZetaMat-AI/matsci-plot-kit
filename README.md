# @zetamat-ai/matsci-plot-kit

[English](./README.md) | [中文](./README.zh-CN.md)

[![npm version](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-plot-kit.svg)](https://www.npmjs.com/package/@zetamat-ai/matsci-plot-kit)
[![Live Demo](https://img.shields.io/badge/Storybook-Live%20Demo-ff4785.svg)](https://zetamat-ai.github.io/matsci-plot-kit/)
[![CI](https://github.com/ZetaMat-AI/matsci-plot-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/ZetaMat-AI/matsci-plot-kit/actions/workflows/ci.yml)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)

`@zetamat-ai/matsci-plot-kit` is an open-source, high-performance **React 19** scientific visualization toolkit for materials science applications. Built on a strictly isolated **Plotly.js + Three.js** dual-engine architecture and powered by **Vite+ (Vite 8 + Rolldown + Oxc + Vitest 5)**, it delivers publication-grade interactive charts for electronic band/DOS, phonon dispersion/DOS, 2D mechanical polar anisotropy, linear optical spectra, and binary/ternary/quaternary phase diagrams.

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

## Overview

`matsci-plot-kit` is a reusable scientific charting toolkit engineered specifically for production materials-science frontends. Rather than bundling heavy UI frameworks or legacy charting wrappers, it provides native React 19 hosts over **Plotly.js** (2D/polar/ternary) and **Three.js** (3D multicomponent phase diagrams), paired with canonical JSON Schemas, pure data adapters, cross-layout synchronization contexts, built-in `en` / `zh-CN` i18n, and fully customizable semantic theme tokens.

If you find this project helpful, please consider giving it a **Star** on [GitHub](https://github.com/ZetaMat-AI/matsci-plot-kit) — **Issues** and **Pull Requests** are always welcome!

## Package Availability

The open-source package is published to the public npm registry under the `@zetamat-ai` scope:

```bash
pnpm add @zetamat-ai/matsci-plot-kit
# or
npm install @zetamat-ai/matsci-plot-kit
```

It is a focused scientific visualization capability package, not a page-level application bundle. It can be understood as:

- a dual-engine, strictly engine-isolated rendering foundation accepting canonical materials-science JSON contracts
- a publishable, flat-by-default collection of standalone and synchronized scientific chart components
- an engineering-oriented toolkit with verified high-density batching, WebGL lifecycle safety, and AI-agent machine-readable documentation

For integration, start with [Quick Start](#quick-start) and [Common Props & Sync Contexts](#common-props--sync-contexts). For maintenance or extension work, review [Architecture](#architecture), [Runtime Flow](#runtime-flow), and [Performance Design and Maintained Optimizations](#performance-design-and-maintained-optimizations).

## Contents

1. [Project Scope](#project-scope)
2. [Core Features](#core-features)
3. [Why This Package Exists](#why-this-package-exists)
4. [Installation](#installation)
5. [Public Exports](#public-exports)
6. [Quick Start](#quick-start)
7. [Common Props & Sync Contexts](#common-props--sync-contexts)
8. [Canonical Data Contracts & Adapters](#canonical-data-contracts--adapters)
9. [Architecture](#architecture)
10. [Runtime Flow](#runtime-flow)
11. [Performance Design and Maintained Optimizations](#performance-design-and-maintained-optimizations)
12. [Interaction and Presentation](#interaction-and-presentation)
13. [Theming, Styling and i18n](#theming-styling-and-i18n)
14. [Export Capabilities](#export-capabilities)
15. [Host Integration Guidance](#host-integration-guidance)
16. [AI-Agent Resources](#ai-agent-resources)
17. [Development Commands](#development-commands)
18. [Release](#release)
19. [Contributing](#contributing)
20. [License](#license)

## Project Scope

`matsci-plot-kit` has intentionally crisp responsibilities:

- accept clean, versioned canonical data payloads (validated via TypeScript & JSON Schema Draft 2020-12)
- render interactive, responsive 2D, polar, ternary, and 3D materials-science plots with native Plotly.js and Three.js runtimes
- support both standalone chart usage and cross-layout synchronized linkage (energy range, frequency unit, polar angle, optical wavelength/energy, and phase diagram candidate selection)
- let hosts customize theme tokens, CSS custom properties, locale dictionaries, icons, and toolbar slots without forking the library

The package is responsible for:

- **Electronic Structure**: `BandStructureChart`, `DensityOfStatesChart`, `BandDosChart` (spin-polarized & SOC-split)
- **Phonon Properties**: `PhononBandChart`, `PhononDosChart`, `PhononBandDosChart` (`THz ↔ cm⁻¹` in-place switching)
- **2D Mechanical Anisotropy**: `YoungsModulusChart`, `PoissonsRatioChart`, `ShearModulusChart`, `MechanicalPolarChart`, `MechanicalPolarGroup` (signed auxetic zero-crossing interpolation + $C_{ij}$ stiffness tensor derivation)
- **Linear Optical Spectra**: `AbsorptionSpectrumChart`, `OpticalAnisotropyChart`, `OpticalSpectrumGroup` (`eV ↔ nm` in-place switching + visible Y auto-rescaling)
- **Phase Diagrams (2D & 3D)**: `BinaryPhaseDiagram`, `TernaryPhaseDiagram2D`, `TernaryPhaseDiagram3D`, `QuaternaryPhaseDiagram3D`, unified lazy-loaded `PhaseDiagram` (`3D ↔ 2D Flat` ternary switch)
- **Pure Data Adapters**: `src/adapters/*` converting raw `pymatgen`, CSV rows, stiffness tensors, and backend DTOs into canonical schemas

The package is **not** responsible for:

- page-level routing, API fetching, authentication, or request caching
- periodic-table search UIs or 3D crystal structure viewers (see companion packages under `ZetaMat-AI`)
- backend convex-hull solvers for multicomponent DFT databases or host business forms

## Core Features

- **Unified Dual-Engine Strategy**: Plotly.js (`scatter`, `scattergl`, `scatterpolar`, `scatterternary`) for all 2D/polar/ternary-2D plots + Three.js for 3D multicomponent phase diagrams.
- **Strict Subpath Isolation**: Granular ESM entry points (`unbundle: true`) verified against the full transitive module graph — 2D subpaths never load `three`; 3D subpaths never load `plotly.js`; `core`/`schemas`/`adapters` never load `react`.
- **Zero Heavy UI Dependencies**: No `react-plotly.js`, Recharts, AntD, Tailwind, or `lucide-react`. Built-in controls use `@base-ui/react`, zero-dependency inline SVGs, and scoped CSS (`:where(.mpk-theme, .mpk-root)`).
- **Standalone & Linked Composability**: Works standalone, as pre-aligned composite groups, or synchronized across arbitrary custom page layouts via four lightweight React sync contexts.
- **Flat, Seamless Default Design**: Clean borderless presentation out of the box (with optional `bordered` card mode), pixel-aligned side-by-side panels, and unobtrusive borderless interactive legend chips.
- **Host-Controlled Theming & Built-in i18n**: Single `DEFAULT_THEME` fully customizable via partial semantic tokens (`theme`) and `--mpk-*` CSS variables; built-in `en` & `zh-CN` locales + `registerLocale()`.
- **Export & Imperative Refs**: Direct `PNG` / `SVG` export and camera/zoom reset from toolbar controls or React 19 `ref` handles.

## Why This Package Exists

Scientific charts in materials platforms often suffer from fragmented engines (mixing Recharts, `react-plotly.js`, custom SVGs, and ad-hoc Three.js canvases), duplicated data parsing, WebGL context leaks, and heavy UI framework lock-in. `matsci-plot-kit` establishes clear engineering boundaries:

- **Complete engine lifecycles**: Direct `Plotly.react` / `ResizeObserver` management and persistent Three.js `WebGLRenderer` lifecycle with deterministic GPU disposal.
- **Focused performance paths**: `null`-gap trace batching, automatic `scattergl` promotion, iterative array scans, in-place unit/theme/status updates, and deduplicated 3D hull buffers.
- **Strict data boundaries**: Canonical TypeScript + JSON Schema Draft 2020-12 contracts keep chart components pure and testable while isolating backend format quirks inside `./adapters`.
- **Host-friendly customization**: Every color token, label, icon, and toolbar slot is overridable without forking chart internals.

## Installation

Install from npm along with only the rendering peer engine(s) you need:

```bash
pnpm add @zetamat-ai/matsci-plot-kit
# Install only what your app uses:
pnpm add plotly.js   # Needed for electronic, phonon, mechanical, optical, phase-diagram/2d
pnpm add three       # Needed for phase-diagram/3d and ThreeHost
```

Peer dependencies:

- `react >=19 <20`
- `react-dom >=19 <20`
- `plotly.js >=2.20.0 <5.0.0` (optional; or inject `plotly.js-dist-min` via `<MatsciPlotProvider plotly={Plotly} />`)
- `three >=0.152.0 <0.195.0` (optional)

Import the package stylesheet once in your app entry:

```ts
import '@zetamat-ai/matsci-plot-kit/style.css';
```

## Public Exports

Subpath entry points for lean host bundles and strict engine isolation:

| Subpath                                               | Contents                                                                                                                                                                                                                                                                                       | Peer Engine           |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `@zetamat-ai/matsci-plot-kit`                         | Full root re-export (`MatsciPlotProvider`, themes, i18n, all charts & sync providers)                                                                                                                                                                                                          | Optional              |
| `@zetamat-ai/matsci-plot-kit/electronic`              | `BandStructureChart`, `DensityOfStatesChart`, `BandDosChart`, `EnergyRangeSyncProvider`                                                                                                                                                                                                        | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phonon`                  | `PhononBandChart`, `PhononDosChart`, `PhononBandDosChart`, `EnergyRangeSyncProvider`                                                                                                                                                                                                           | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/mechanical`              | `MechanicalPolarChart`, `YoungsModulusChart`, `PoissonsRatioChart`, `ShearModulusChart`, `MechanicalPolarGroup`, `MechanicalAngleSyncProvider`                                                                                                                                                 | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/optical`                 | `AbsorptionSpectrumChart`, `OpticalAnisotropyChart`, `OpticalSpectrumGroup`, `OpticalSyncProvider`                                                                                                                                                                                             | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phase-diagram/2d`        | `BinaryPhaseDiagram`, `TernaryPhaseDiagram2D`, `PhaseDiagramSyncProvider`                                                                                                                                                                                                                      | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/phase-diagram/3d`        | `TernaryPhaseDiagram3D`, `QuaternaryPhaseDiagram3D`, `PhaseDiagram3DScene`, `PhaseDiagramSyncProvider`                                                                                                                                                                                         | `three`               |
| `@zetamat-ai/matsci-plot-kit/phase-diagram`           | Unified lazy-loaded `PhaseDiagram` (Binary 2D, Ternary 3D ↔ 2D Flat, Quaternary 3D)                                                                                                                                                                                                            | `plotly.js` + `three` |
| `@zetamat-ai/matsci-plot-kit/adapters`                | Pure conversion utilities (`adaptBandStructure`, `adaptDensityOfStates`, `adaptPhononDispersion`, `adaptPhononDos`, `adaptMechanicalPolar`, `adaptOpticalSpectrum`, `adaptPhaseDiagramPlot`, `deriveMechanicalPolarFromStiffness2D`, `computeBinaryLowerConvexHull`, `energyEvToWavelengthNm`) | None                  |
| `@zetamat-ai/matsci-plot-kit/schemas`                 | Canonical TypeScript types, runtime validators, JSON Schema Draft 2020-12 builders                                                                                                                                                                                                             | None                  |
| `@zetamat-ai/matsci-plot-kit/plotly`                  | Low-level React 19 `PlotlyHost`, lazy partial loader, trace batching & WebGL utilities                                                                                                                                                                                                         | `plotly.js`           |
| `@zetamat-ai/matsci-plot-kit/three`                   | Low-level React 19 `ThreeHost`, framework-agnostic `ThreeSceneEngine`, Three.js disposal helpers                                                                                                                                                                                               | `three`               |
| `@zetamat-ai/matsci-plot-kit/core`                    | Framework-agnostic theme tokens, i18n, schemas, Plotly loader, `ThreeSceneEngine` (zero React)                                                                                                                                                                                                 | Optional              |
| `@zetamat-ai/matsci-plot-kit/style.css`               | Scoped package stylesheet (`:where(.mpk-theme, .mpk-root)`)                                                                                                                                                                                                                                    | None                  |
| `@zetamat-ai/matsci-plot-kit/llms.txt` & `./SKILL.md` | Bundled AI-agent guide and consumer integration skill                                                                                                                                                                                                                                          | None                  |
| `@zetamat-ai/matsci-plot-kit/schemas/*.schema.json`   | Machine-readable JSON Schemas (`all`, `electronic`, `phonon`, `mechanical`, `optical`, `phase-diagram`)                                                                                                                                                                                        | None                  |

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

### Unified Phase Diagram (Binary / Ternary 3D ↔ 2D / Quaternary 3D) with Synced Table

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

// Phonon dispersion + DOS with in-place THz <-> cm^-1 unit toggle
<PhononBandDosChart dispersion={phononDisp} dos={phononDos} defaultUnit="THz" height={420} />

// 3-panel 2D mechanical anisotropy derived directly from a 2D stiffness tensor C_ij
<MechanicalPolarGroup data={{ stiffnessTensor }} height={340} />

// 2-panel linear optical absorption & anisotropy with synced eV <-> nm and X-range zoom
<OpticalSpectrumGroup data={opticalData} defaultXUnit="ev" height={360} />
```

## Common Props & Sync Contexts

### Layout & Chrome

- `title` / `subtitle`: optional chart heading and secondary metadata
- `height`: explicit chart canvas height (number in px or CSS length)
- `bare`: removes outer header/footer chrome for seamless embedding inside custom multi-panel grids
- `bordered` (on `ChartShell`): opts into a bordered card container (flat borderless layout is the default)
- `showControls`: toggles built-in interactive controls (range inputs, unit switchers, reset, export, fullscreen)
- `toolbarSlot` / `headerExtra`: replace or extend toolbar actions
- `icons`: partial `MatsciPlotIcons` overrides for any toolbar icon slot
- `className` / `style`: host container hooks

### Rendering & Performance

- `webglThreshold`: vertex/point count threshold above which Plotly traces automatically upgrade from `scatter` to `scattergl` (defaults to `5000`)
- `plotly`: optional per-component or Provider-level Plotly runtime injection (supports `plotly.js-dist-min` or custom partial builds)
- `showYAxisLabels` (on `DensityOfStatesChart` / `PhononDosChart`): set `false` when placing a standalone DOS panel flush to the right of a linked Band/Phonon Dispersion panel for pixel-aligned grids

### Cross-Layout Sync Providers

| Provider                      | Synchronized State                                                                                       | Target Components                                                                                                                      |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `EnergyRangeSyncProvider`     | `yRange`, `hoverEnergy`, `frequencyUnit` (`THz` / `cm-1`)                                                | `BandStructureChart`, `DensityOfStatesChart`, `PhononBandChart`, `PhononDosChart`                                                      |
| `MechanicalAngleSyncProvider` | `hoveredAngle`, `pinnedAngle` ($\theta \in [0^\circ, 360^\circ)$)                                        | `MechanicalPolarChart`, `YoungsModulusChart`, `PoissonsRatioChart`, `ShearModulusChart`                                                |
| `OpticalSyncProvider`         | `xUnit` (`ev` / `nm`), `xRange`, `hoverX`                                                                | `AbsorptionSpectrumChart`, `OpticalAnisotropyChart`                                                                                    |
| `PhaseDiagramSyncProvider`    | `selectedId`, `hoveredId`, `visibleStatuses`, `metastableThresholdMev`, `energyRange`, `ternaryViewMode` | `BinaryPhaseDiagram`, `TernaryPhaseDiagram2D`, `TernaryPhaseDiagram3D`, `QuaternaryPhaseDiagram3D`, `PhaseDiagram`, custom host tables |

## Canonical Data Contracts & Adapters

All chart components accept strictly typed **Canonical Data Schemas** (validated with helpful dev-mode warnings) and publish matching **JSON Schema Draft 2020-12** files:

| Domain        | Canonical TypeScript Interfaces                                                   | Packaged JSON Schema                  | Pure Adapter(s) (`./adapters`)                                 |
| ------------- | --------------------------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------- |
| Electronic    | `BandStructureData`, `DensityOfStatesData`                                        | `./schemas/electronic.schema.json`    | `adaptBandStructure`, `adaptDensityOfStates`                   |
| Phonon        | `PhononDispersionData`, `PhononDosData`                                           | `./schemas/phonon.schema.json`        | `adaptPhononDispersion`, `adaptPhononDos`                      |
| Mechanical    | `MechanicalPolarData`, `MechanicalPolarSeries`                                    | `./schemas/mechanical.schema.json`    | `adaptMechanicalPolar`, `deriveMechanicalPolarFromStiffness2D` |
| Optical       | `OpticalSpectrumData`                                                             | `./schemas/optical.schema.json`       | `adaptOpticalSpectrum`, `energyEvToWavelengthNm`               |
| Phase Diagram | `BinaryPhaseDiagramData`, `TernaryPhaseDiagramData`, `QuaternaryPhaseDiagramData` | `./schemas/phase-diagram.schema.json` | `adaptPhaseDiagramPlot`, `computeBinaryLowerConvexHull`        |

Keep raw API DTOs, `pymatgen` exports, CSV parsing, and compliance-tensor calculations inside the pure `./adapters` boundary so chart components stay predictable and decoupled from backend dialects.

## Architecture

### 1. React Component & Composite Layer

Domain-specific chart components (`src/charts/{electronic,phonon,mechanical,optical,phase-diagram}`) wrap pure plot builders or 3D controllers inside `ChartShell`, wiring controlled props, optional sync contexts, and imperative React 19 `ref` handles.

### 2. Synchronization & Provider Layer

`MatsciPlotProvider` supplies merged semantic theme tokens, localized message dictionaries, and optional injected Plotly runtimes. Four isolated Sync Context Providers (`src/sync/*`) coordinate multi-panel interaction without coupling unrelated charts.

### 3. Dual-Engine Host Layer

- **`PlotlyHost` (`src/core/plotly/`)**: Native React 19 wrapper directly driving `Plotly.react`, `Plotly.relayout`, `Plotly.Plots.resize`, and `Plotly.purge`, with lazy modular trace loading (`plotly.js/lib/*`) and `ResizeObserver` RAF coalescing.
- **`ThreeSceneEngine` & `ThreeHost` (`src/core/three/`)**: Framework-agnostic Three.js runtime managing `WebGLRenderer`, `PerspectiveCamera`, `OrbitControls`, on-demand rendering, visibility auto-pause, cached viewport dimensions, on-demand PNG capture, and strict resource disposal.

### 4. Pure Plot Builders & 3D Geometry Layer

Pure TypeScript modules (`electronicPlotBuilder.ts`, `phononPlotBuilder.ts`, `mechanicalPolarBuilder.ts`, `opticalPlotBuilder.ts`, `binaryPhasePlotBuilder.ts`, `ternary2dPlotBuilder.ts`, `3d/geometry.ts`, `3d/PhaseDiagram3DScene.ts`) compute traces, layouts, projections, and deduplicated hull buffers deterministically with zero React dependency — enabling millisecond-level unit testing and benchmarking.

### 5. Canonical Schemas & Pure Adapters Layer

Zero-React, zero-engine modules (`src/schemas/*`, `src/adapters/*`) define canonical TypeScript types, runtime validators, JSON Schema Draft 2020-12 generators, and backend/scientific format normalizers.

## Runtime Flow

### Plotly 2D / Polar / Ternary-2D Flow

1. Host normalizes upstream data via `@zetamat-ai/matsci-plot-kit/adapters` (or passes canonical JSON directly).
2. Chart component validates payload in dev mode and memoizes pure `traces`, `layout`, and required `modules`.
3. `PlotlyHost` lazily loads only the needed Plotly trace modules (or uses the host-injected runtime) and calls `Plotly.react`.
4. Container size changes coalesce via `use-resize-observer` + `requestAnimationFrame` into `Plotly.Plots.resize`.
5. Unit switches (`eV ↔ nm`, `THz ↔ cm⁻¹`) and range/hover interactions update traces/layout in place without remounting or purging the Plotly graph.
6. Unmount invokes `Plotly.purge` cleanly.

### Three.js 3D Phase Diagram Flow

1. `ThreeHost` mounts a persistent `ThreeSceneEngine` and instantiates `PhaseDiagram3DScene`.
2. `PhaseDiagram3DScene` projects 3D coordinates, builds deduplicated hull meshes/edges and three per-status `THREE.Points` batches (`other`, `metastable`, `stable`), and attaches pointer raycasting + bottom-left XYZ orientation gizmo.
3. Legend visibility toggles mutate `pointsMesh.visible` in $O(1)$; selection, hover, theme, and energy range updates mutate scene state **in place** without tearing down the WebGL context or resetting `OrbitControls`.
4. Render frames run strictly on demand (camera damping, resize, or dirty state) and automatically pause when scrolled offscreen (`IntersectionObserver`) or hidden (`document.visibilitychange`).
5. Unmount disposes all scene-owned geometries, materials, and textures via `disposeThreeHierarchy` (preserving shared caches marked with `markSharedThreeResource`) and calls `renderer.dispose()` + `forceContextLoss()`.

## Performance Design and Maintained Optimizations

### Direct `Plotly.react` Without `react-plotly.js`

Removing `react-plotly.js` eliminates React 19 peer conflicts, legacy class-component overhead, and redundant full-plot rebuilds. Event handlers are stabilized via refs, and range inputs commit cleanly on Enter/blur rather than triggering redraws per keystroke.

### `null`-Gap Trace Batching

Multi-band electronic and phonon dispersion plots merge all branches sharing a legend channel (e.g., Spin Up, Spin Down, Band A/B) into 1–2 `null`-separated coordinate arrays, collapsing hundreds of SVG `<g>` DOM nodes into a single trace while preserving seam discontinuities (`breakIndices`).

### Automatic WebGL (`scattergl`) Promotion & Iterative Bounds

Payloads exceeding `webglThreshold` (default 5,000 points, e.g., dense 10,000-candidate binary phase diagrams or high-resolution band grids) automatically upgrade to `scattergl`. All min/max scans use iterative loops instead of `Math.min(...arr)` spreads to avoid call-stack overflows on large datasets.

### Persistent Three.js Contexts & Zero Per-Frame Reflow

Toggling status filters, changing themes, or updating selections never recreates `WebGLRenderer`. Viewport dimensions are cached from `ResizeObserver` (eliminating per-frame `getBoundingClientRect()` calls), and scratch `Vector3` buffers eliminate per-frame heap churn.

### Deduplicated Quaternary Hull Geometry

Adjacent tetrahedral cells in 4-component phase diagrams share interior triangular faces and edges. `PhaseDiagram3DScene` and `buildQuaternaryHullBuffers` deduplicate shared triangles and edges globally while coloring stability regions by dominant element, nearly halving GPU triangle counts.

### On-Demand PNG Capture & Deterministic GPU Disposal

PNG export triggers a single synchronous `renderNow()` immediately before `canvas.toDataURL()`, avoiding the runtime memory/bandwidth penalty of permanent `preserveDrawingBuffer: true`. Shared textures are tracked via `markSharedThreeResource` so `disposeThreeHierarchy` releases 100% of scene-owned GPU memory on teardown without corrupting shared caches.

### Verified Benchmarks (`pnpm benchmark`)

Measured against production Rolldown ESM bundles (`dist/*.js`) on Node 22:

| Benchmark Scenario                                      | Median Latency | Key Optimization Verification                         |
| ------------------------------------------------------- | -------------: | ----------------------------------------------------- |
| Electronic Band+DOS (100 bands × 200 k-pts + 1k DOS)    |    **0.45 ms** | Collapsed to **2 band traces**, auto `scattergl=true` |
| Binary Phase Diagram (10,000 pts + monotone-chain hull) |    **4.40 ms** | Auto `scattergl=true`                                 |
| Ternary 3D Coordinate Projection (10,000 pts)           |    **0.14 ms** | Zero per-point heap allocation                        |
| Quaternary Hull Deduplication (2,058 tetrahedral cells) |    **7.17 ms** | Triangles `8,232 → 4,410` (**-46.4%** GPU triangles)  |
| Three.js 30-Round Hierarchy Dispose Audit               |    **1.57 ms** | `30/30` geo/mat/tex disposed, `0` shared leaks        |

## Interaction and Presentation

### Flat Borderless Default & Interactive Legend Chips

Charts render flat and flush by default (`ChartShell` renders without outer card borders or drop shadows unless `bordered` is passed), keeping multi-panel dashboards visually clean and pixel-aligned. Phase status filters (`Stable`, `Metastable`, `Unstable`) and spin/SOC band toggles use lightweight borderless `legend-chip` toggles that dim smoothly when hidden.

### Built-In Zero-Dependency Toolbar & Icons

All toolbar icons (`resetView`, `download`, `fullscreen`, `exitFullscreen`, `edit`, `check`, `close`) are built-in inline SVGs. Override any slot with custom `ReactNode` icons via `icons?: Partial<MatsciPlotIcons>`, hide built-in controls with `showControls={false}`, or supply custom controls via `toolbarSlot` / `headerExtra`.

### Fullscreen Mode

Fullscreen transitions expand the chart container via fixed overlay (`Escape` key supported) without tearing down Plotly graphs or Three.js WebGL contexts.

## Theming, Styling and i18n

### Semantic Theme Tokens & CSS Variables

Rather than shipping opinionated light/dark mode switchers, `@zetamat-ai/matsci-plot-kit` exports a single `DEFAULT_THEME` and `createMatsciPlotTheme()`. Pass any partial `MatsciPlotThemeTokens` to `<MatsciPlotProvider theme={...} />` (supports nested provider merging) or per component, and/or override `--mpk-*` CSS variables under `.mpk-theme` / `.mpk-root` — one token model automatically synchronizes UI controls, Plotly layouts/traces, and Three.js canvases:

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

### Internationalization

- Built-in locales: `'en'` and `'zh-CN'` (`<MatsciPlotProvider locale="zh-CN">`).
- Add custom locales globally with `registerLocale('ja', partialMessages)` or override specific strings per component via `texts`.

## Export Capabilities

- **2D / Polar / Ternary-2D (Plotly)**: Toolbar or imperative ref (`hostRef.current?.exportPng()`, `hostRef.current?.exportSvg()`) with configurable resolution and filename.
- **3D Phase Diagrams (Three.js)**: On-demand WebGL frame capture (`exportPng()`) compositing the current 3D view with an optional crisp legend bar onto an offscreen canvas.

## Host Integration Guidance

- **Prefer Granular Subpaths**: Import `@zetamat-ai/matsci-plot-kit/electronic` or `@zetamat-ai/matsci-plot-kit/phase-diagram/2d` instead of the root entry whenever you only need 2D charts, ensuring `three` is never bundled.
- **Reuse an Existing Plotly Bundle**: If your host already bundles `plotly.js-dist-min` or a custom partial Plotly build, pass `plotly={Plotly}` to `<MatsciPlotProvider />` to avoid bundling duplicate Plotly code.
- **Normalize Upstream with `./adapters`**: Convert raw backend DTOs, `pymatgen` JSON, CSV tables, or $C_{ij}$ matrices via `@zetamat-ai/matsci-plot-kit/adapters` in your data layer.
- **Deduplicate Peer Dependencies**: Let the host own `react`, `react-dom`, `plotly.js`, and `three` via peer dependencies.

## AI-Agent Resources

This repository and npm package ship dedicated machine-readable artifacts for AI coding assistants:

- **Concise LLM Guide**: `@zetamat-ai/matsci-plot-kit/llms.txt` · https://zetamat-ai.github.io/matsci-plot-kit/llms.txt
- **Full Single-File Context**: https://zetamat-ai.github.io/matsci-plot-kit/llms-full.txt (auto-extracted TypeScript props, schemas, sync interfaces, and full README)
- **Consumer Integration Skill**: `@zetamat-ai/matsci-plot-kit/SKILL.md` · https://zetamat-ai.github.io/matsci-plot-kit/SKILL.md
- **JSON Schema Draft 2020-12 Catalog**: `@zetamat-ai/matsci-plot-kit/schemas/*.schema.json` · https://zetamat-ai.github.io/matsci-plot-kit/schemas/all.schema.json
- **Release RSS Feed**: https://zetamat-ai.github.io/matsci-plot-kit/rss.xml

## Development Commands

```bash
pnpm install
pnpm storybook        # Start Storybook 11 dev server (port 6008)
pnpm exec vp check    # Oxfmt formatting check + Oxlint
pnpm typecheck        # TypeScript strict type checking
pnpm test             # Vitest 5 unit & schema contract tests
pnpm build            # Rolldown/tsdown ESM build + .d.ts + CSS + root AI assets
pnpm check:isolation  # Full transitive ESM engine isolation verification
pnpm publint          # Package exports & tarball validation
pnpm benchmark        # High-density geometry/batching & 30-round Three.js disposal benchmark
pnpm build-storybook  # Static Storybook + GitHub Pages AI assets
pnpm check            # Run vp check + test + build + check:isolation
```

All Storybook stories run completely offline using built-in fixtures with zero backend/token dependencies.

## Release

Common release commands:

```bash
pnpm release:prepare patch
pnpm release:prepare 0.2.0 --notes "Describe the release"
pnpm release:publish:npm --dry-run
pnpm release:publish:mirror
```

- **GitHub Pages (Storybook + AI Assets)**: Every push to `main` runs [.github/workflows/deploy-storybook.yml](./.github/workflows/deploy-storybook.yml), building the library and static Storybook (including `llms.txt`, `llms-full.txt`, `SKILL.md`, `rss.xml`, and `schemas/*.schema.json`) and deploying to https://zetamat-ai.github.io/matsci-plot-kit/.
- **Open-source npm release (`@zetamat-ai/matsci-plot-kit`)**: Recommended via [.github/workflows/publish-npm.yml](./.github/workflows/publish-npm.yml) by pushing a version tag `v<version>` matching `package.json` (or triggering manually via `workflow_dispatch` with optional `dry_run` / `tag`). Supports **npm Trusted Publishing (OIDC)** with `--provenance` when `NPM_TOKEN` is unset, as well as `NPM_TOKEN` fallback.
- **Custom/private mirror release**: Copy [.env.publish.example](./.env.publish.example) to `.env.publish.local` (gitignored), configure `MIRROR_REGISTRY` / `MIRROR_SCOPE` / `MIRROR_NPMRC`, and run `pnpm release:publish:mirror`.

## Contributing

We warmly welcome **Stars**, **Issues**, and **Pull Requests**!

Please read our [Contributing Guide](./CONTRIBUTING.md) ([中文贡献指南](./CONTRIBUTING.zh-CN.md)) and [CHANGELOG.md](./CHANGELOG.md).

Companion open-source packages under **ZetaMat-AI**:

- [`@zetamat-ai/matsci-crystal-viewer-kit`](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit) — Interactive 3D crystal structure & phonon animation viewer
- [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit) — Periodic table & materials search controls

## License

This project is licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) (`LicenseRef-MITNC-1.0`) © ZetaMat-AI contributors.
