# Changelog

All notable changes to `@zetamat-ai/matsci-viz-kit` are documented in this file.

## 0.1.0 - 2026-12-07

- Rebuilt `@zetamat-ai/matsci-viz-kit` foundation on Rollup 4 + SWC + `rollup-plugin-dts` with granular ESM subpath exports (`preserveModules: true`), Vitest 4, and Storybook 11.
- Standardized on React 19 (`>=19 <20`) with optional `plotly.js` (`>=2.20.0 <5.0.0`) and `three` (`>=0.152.0 <0.195.0`) peer dependencies.
- Added `MatsciVizProvider` with built-in `en` / `zh-CN` i18n, `light` / `dark` / `auto` themes driving CSS variables, Plotly layouts, and Three.js scenes, plus sync context providers and zero-dependency UI primitives.
- Added canonical data schemas, runtime validators, and JSON Schema Draft 2020-12 exports for electronic band/DOS, phonon dispersion/DOS, mechanical 2D polar, linear optical, and binary/ternary/quaternary phase diagrams.
- Added React 19 native `PlotlyHost` (direct `Plotly.react` + `ResizeObserver` + lazy trace registration + optional Plotly injection) and framework-agnostic `ThreeSceneEngine` / `ThreeHost` (on-demand rendering, visibility pause, zero-reflow sizing, on-demand PNG export, strict GPU disposal).
