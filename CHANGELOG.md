# Changelog

All notable changes to `@zetamat-ai/matsci-viz-kit` are documented in this file.

## 0.1.1 - 2026-12-07

- Hardened `PlotlyHost` and `ThreeHost` lifecycles: fixed `runtimeRef` initial sync, guaranteed Plotly DOM event binding after async `Plotly.react` resolves with clean unbind/purge teardown, and handled `OrbitControls` dynamic import errors.
- Stabilized `useMatsciViz` memoization by field dependencies so fresh inline override objects no longer bust downstream memos.
- Split volatile hover state from stable state across `EnergyRangeSyncProvider`, `OpticalSyncProvider`, and `PhaseDiagramSyncProvider`, and deduplicated equal state updates to eliminate redundant chart/toolbar re-renders on hover.
- Decoupled 2D hover crosshairs from full `Plotly.react` redraws in Electronic, Phonon, and Optical charts via RAF-coalesced `Plotly.relayout({ shapes })`, and separated mechanical polar angle cursor rendering from curve normalization/zero-crossing splitting.
- Eliminated triple initial geometry rebuilds, redundant hover renders, and ghost pointerleave RAFs in `PhaseDiagram3DScene`, synced DPR point sizes on resize, and removed dead code and duplicated control state across 2D/3D phase diagrams.
- Eliminated cross-domain subpath bundle leaks (`phonon` no longer pulls `electronicPlotBuilder`; `phase-diagram-2d`/`3d`/`optical`/`mechanical` no longer pull unrelated schemas or sync providers), enforced in `pnpm check:isolation`.
- Added lazy production-skipping schema validation thunks (`warnInvalidSchema`) and performance/leak regression tests.

## 0.1.0 - 2026-12-07

- Rebuilt `@zetamat-ai/matsci-viz-kit` foundation on Vite+ (`vite-plus` / Vite 8 + Rolldown + `vp pack` / `tsdown` + Oxlint / Oxfmt + Vitest 5 + LightningCSS) with granular ESM subpath exports (`unbundle: true`) and Storybook 11.
- Standardized on React 19 (`>=19 <20`) with optional `plotly.js` (`>=2.20.0 <5.0.0`) and `three` (`>=0.152.0 <0.195.0`) peer dependencies.
- Added `MatsciVizProvider` with built-in `en` / `zh-CN` i18n and customizable semantic theme tokens (`DEFAULT_THEME` + `createMatsciVizTheme` + `--mvk-*` CSS variables) driving UI, Plotly layouts, and Three.js scenes, plus sync context providers and zero-dependency UI primitives.
- Added canonical data schemas, runtime validators, and JSON Schema Draft 2020-12 exports for electronic band/DOS, phonon dispersion/DOS, mechanical 2D polar, linear optical, and binary/ternary/quaternary phase diagrams.
- Added React 19 native `PlotlyHost` (direct `Plotly.react` + `ResizeObserver` + lazy trace registration + optional Plotly injection) and framework-agnostic `ThreeSceneEngine` / `ThreeHost` (on-demand rendering, visibility pause, zero-reflow sizing, on-demand PNG export, strict GPU disposal).
- Implemented Phase 2 2D scientific charts (`BandStructureChart`, `DensityOfStatesChart`, `BandDosChart`, `PhononBandChart`, `PhononDosChart`, `PhononBandDosChart`, `MechanicalPolarChart`, `YoungsModulusChart`, `PoissonsRatioChart`, `ShearModulusChart`, `MechanicalPolarGroup`, `AbsorptionSpectrumChart`, `OpticalAnisotropyChart`, `OpticalSpectrumGroup`) with standalone & linked composability.
- Implemented pure `ml2ddb-cloud` & `pymatgen` data adapters in `@zetamat-ai/matsci-viz-kit/adapters` (`adaptBandStructure`, `adaptDensityOfStates`, `adaptPhononDispersion`, `adaptPhononDos`, `adaptMechanicalPolar`, `adaptOpticalSpectrum`, `adaptPhaseDiagramPlot`).
- Implemented Phase 3 Phase Diagrams: Plotly-backed `BinaryPhaseDiagram` (automatic `scattergl` + monotone-chain lower convex hull fallback) and `TernaryPhaseDiagram2D` (`scatterternary`), Three.js-backed `TernaryPhaseDiagram3D` (prism with in-place status/energy/selection/theme updates) and `QuaternaryPhaseDiagram3D` (tetrahedron with shared-face deduplication), and lazy-loaded unified `PhaseDiagram` switcher with `PhaseDiagramSyncProvider`.
- Added Storybook 11 interactive showcase stories across all chart domains, performance & 30-round Three.js lifecycle benchmark (`pnpm benchmark`), and transitive ESM engine isolation checker (`pnpm check:isolation`).
