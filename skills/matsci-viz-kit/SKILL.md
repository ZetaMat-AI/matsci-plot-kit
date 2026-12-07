---
name: 'matsci-viz-kit'
description: 'Guide for integrating @zetamat-ai/matsci-viz-kit scientific visualization components (Band/DOS, Phonon, Mechanical Polar, Linear Optical, Binary/Ternary/Quaternary Phase Diagrams) in React 19 apps with Plotly.js and Three.js.'
---

# Using `@zetamat-ai/matsci-viz-kit`

## Install & Peer Dependencies

```bash
pnpm add @zetamat-ai/matsci-viz-kit
# Install only the engine(s) you use:
pnpm add plotly.js      # Required for electronic, phonon, mechanical, optical, phase-diagram/2d
pnpm add three          # Required for phase-diagram/3d and ThreeHost
```

Supported peer ranges:

- `react` / `react-dom`: `>=19 <20`
- `plotly.js`: `>=2.20.0 <5.0.0` (optional; or inject `plotly.js-dist-min` via `<MatsciVizProvider plotly={Plotly} />`)
- `three`: `>=0.152.0 <0.195.0` (optional)

Import the scoped stylesheet once in your app entry:

```tsx
import '@zetamat-ai/matsci-viz-kit/style.css';
```

## Subpath Imports (Tree-Shaking & Engine Isolation)

Always prefer domain subpaths over the root entry so bundlers avoid pulling unused engines:

- `@zetamat-ai/matsci-viz-kit/electronic` — `BandStructureChart`, `DensityOfStatesChart`, `BandDosChart`, `EnergyRangeSyncProvider` (Plotly only, zero Three.js)
- `@zetamat-ai/matsci-viz-kit/phonon` — `PhononBandChart`, `PhononDosChart`, `PhononBandDosChart`, `EnergyRangeSyncProvider` (Plotly only, zero Three.js)
- `@zetamat-ai/matsci-viz-kit/mechanical` — `MechanicalPolarChart`, `YoungsModulusChart`, `PoissonsRatioChart`, `ShearModulusChart`, `MechanicalPolarGroup`, `MechanicalAngleSyncProvider` (Plotly `scatterpolar`, zero Three.js)
- `@zetamat-ai/matsci-viz-kit/optical` — `AbsorptionSpectrumChart`, `OpticalAnisotropyChart`, `OpticalSpectrumGroup`, `OpticalSyncProvider` (Plotly only, zero Three.js)
- `@zetamat-ai/matsci-viz-kit/phase-diagram/2d` — `BinaryPhaseDiagram`, `TernaryPhaseDiagram2D`, `PhaseDiagramSyncProvider` (Plotly only, zero Three.js)
- `@zetamat-ai/matsci-viz-kit/phase-diagram/3d` — `TernaryPhaseDiagram3D`, `QuaternaryPhaseDiagram3D`, `PhaseDiagram3DScene`, `PhaseDiagramSyncProvider` (Three.js only, zero Plotly)
- `@zetamat-ai/matsci-viz-kit/phase-diagram` — Unified auto-switching `PhaseDiagram` with lazy-loaded 2D/3D chunks (Plotly + Three.js)
- `@zetamat-ai/matsci-viz-kit/adapters` — Pure data adapters (`adaptBandStructure`, `adaptDensityOfStates`, `adaptPhononDispersion`, `adaptPhononDos`, `adaptMechanicalPolar`, `adaptOpticalSpectrum`, `adaptPhaseDiagramPlot`, `deriveMechanicalPolarFromStiffness2D`, `computeBinaryLowerConvexHull`)
- `@zetamat-ai/matsci-viz-kit/schemas` — Canonical TypeScript interfaces, runtime validators, JSON Schema Draft 2020-12 builders
- `@zetamat-ai/matsci-viz-kit/plotly` — Low-level React 19 `PlotlyHost`
- `@zetamat-ai/matsci-viz-kit/three` — Low-level React 19 `ThreeHost` & framework-agnostic `ThreeSceneEngine`

## Global Theme, i18n, and Plotly Injection

Wrap your application or page section in `MatsciVizProvider`:

```tsx
import { MatsciVizProvider } from '@zetamat-ai/matsci-viz-kit';

export function App({ children }: { children: React.ReactNode }) {
  return (
    <MatsciVizProvider locale="zh-CN" theme={{ primary: '#0f766e', bandPrimary: '#0f766e' }}>
      {children}
    </MatsciVizProvider>
  );
}
```

- Built-in locales: `'en'` and `'zh-CN'`. Register extra locales with `registerLocale()` or pass per-component `texts` overrides.
- Customizable theming: pass any partial `MatsciVizThemeTokens` object via `theme` (on `MatsciVizProvider` or per component, with nested provider merging) and/or override `--mvk-*` CSS variables under `.mvk-theme` / `.mvk-root` — the library ships a single `DEFAULT_THEME` and leaves light/dark/brand palettes to the host.
- If your app bundles `plotly.js-dist-min` instead of `plotly.js`, pass `plotly={Plotly}` to `MatsciVizProvider` or individual charts.

## Standalone vs Linked Sync Patterns

- **All-in-one coupled charts**: Use `BandDosChart`, `PhononBandDosChart`, `MechanicalPolarGroup`, `OpticalSpectrumGroup`, or `PhaseDiagram` when you want built-in alignment and linkage.
- **Custom layouts**: Wrap independent charts (or charts + your own data table) in `EnergyRangeSyncProvider` (syncs `yRange`, `hoverEnergy`, and phonon `frequencyUnit`), `OpticalSyncProvider`, `MechanicalAngleSyncProvider`, or `PhaseDiagramSyncProvider`. When placing `DensityOfStatesChart` or `PhononDosChart` flush to the right of a linked dispersion/band chart, pass `bare`, `showControls={false}`, and `showYAxisLabels={false}` for pixel-aligned grids.
- **Flat by default**: `ChartShell` renders flat and borderless without card clutter; pass `bordered` if a host explicitly wants a card frame.

## Data Contracts & Machine-Readable Schemas

All chart components expect canonical data matching the packaged JSON Schemas:

- `@zetamat-ai/matsci-viz-kit/schemas/electronic.schema.json`
- `@zetamat-ai/matsci-viz-kit/schemas/phonon.schema.json`
- `@zetamat-ai/matsci-viz-kit/schemas/mechanical.schema.json`
- `@zetamat-ai/matsci-viz-kit/schemas/optical.schema.json`
- `@zetamat-ai/matsci-viz-kit/schemas/phase-diagram.schema.json`
- `@zetamat-ai/matsci-viz-kit/schemas/all.schema.json`

Always convert raw API / `ml2ddb-cloud` / `pymatgen` DTOs first using `@zetamat-ai/matsci-viz-kit/adapters` (for example, `adaptPhaseDiagramPlot(payload)` handles both `MaterialHullPlotView` and camelCase `PredictionHullView` with unsorted segments).
