# Changelog

All notable changes to `@zetamat-ai/matsci-plot-kit` are documented in this file.

## 0.1.2 - 2026-12-28

Package: `@zetamat-ai/matsci-plot-kit`

- fix: align interactive parity and resolve bugs across all chart domains

## 0.1.1 - 2026-12-22

Package: `@zetamat-ai/matsci-plot-kit`

- feat(electronic,phonon): align band and phonon normalization with materials-science standards
- chore(license): switch license to MIT + NO CLAUDE (MITNC-1.0)

## 0.1.0 - 2026-12-08

- Initial release of `@zetamat-ai/matsci-plot-kit`, built on Vite+ (`vite-plus` / Vite 8 + Rolldown + `vp pack` + Oxlint / Oxfmt + Vitest 5) with granular ESM subpath exports (`unbundle: true`) and Storybook 11.
- Standardized on React 19 (`>=19 <20`) with optional `plotly.js` (`>=2.20.0 <5.0.0`) and `three` (`>=0.152.0 <0.195.0`) peer dependencies and strict transitive ESM engine & domain isolation (`pnpm check:isolation`).
- Added `MatsciPlotProvider` with built-in `en` / `zh-CN` i18n, customizable semantic theme tokens (`DEFAULT_THEME` + `createMatsciPlotTheme` + `--mpk-*` CSS variables), split volatile-hover sync context providers (`EnergyRangeSyncProvider`, `OpticalSyncProvider`, `MechanicalAngleSyncProvider`, `PhaseDiagramSyncProvider`), and zero-dependency UI primitives.
- Added canonical data schemas, lazy production-skipping runtime validators, and JSON Schema Draft 2020-12 exports for electronic band/DOS, phonon dispersion/DOS, mechanical 2D polar, linear optical, and binary/ternary/quaternary phase diagrams.
- Added React 19 native `PlotlyHost` (direct `Plotly.react` + `ResizeObserver` + lazy trace registration + RAF-coalesced `Plotly.relayout` hover crosshairs) and framework-agnostic `ThreeSceneEngine` / `ThreeHost` (on-demand rendering, visibility pause, adaptive DPR, on-demand PNG export, strict GPU disposal).
- Implemented 2D scientific charts (`BandStructureChart`, `DensityOfStatesChart`, `BandDosChart`, `PhononBandChart`, `PhononDosChart`, `PhononBandDosChart`, `MechanicalPolarChart`, `YoungsModulusChart`, `PoissonsRatioChart`, `ShearModulusChart`, `MechanicalPolarGroup`, `AbsorptionSpectrumChart`, `OpticalAnisotropyChart`, `OpticalSpectrumGroup`).
- Implemented 2D/3D Phase Diagrams (`BinaryPhaseDiagram`, `TernaryPhaseDiagram2D`, `TernaryPhaseDiagram3D`, `QuaternaryPhaseDiagram3D`, and lazy-loaded unified `PhaseDiagram`) and pure data adapters (`@zetamat-ai/matsci-plot-kit/adapters`).
- Added Storybook 11 showcase, AI-agent assets (`llms.txt`, `llms-full.txt`, `SKILL.md`, `schemas/*.schema.json`), performance & lifecycle benchmark (`pnpm benchmark`), and GitHub Actions CI / GitHub Pages / npm Trusted Publishing workflows.
