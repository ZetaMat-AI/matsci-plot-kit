# Changelog

All notable changes to `@zetamat-ai/matsci-viz-kit` are documented in this file.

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
