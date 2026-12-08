# `@zetamat-ai/matsci-plot-kit` Architecture Specification

## 1. Positioning & Goals

`@zetamat-ai/matsci-plot-kit` is a high-performance, strongly typed React 19 scientific visualization toolkit for materials science applications, engineered as a sibling package to `@zetamat-ai/matsci-crystal-viewer-kit` and `@zetamat-ai/matsci-search-periodic-kit`.

### Agreed Core Design Decisions

1. **Packaging & Distribution**: Single npm package (`@zetamat-ai/matsci-plot-kit`) with granular ESM subpath exports (`preserveModules: true`), rolled-up `.d.ts` per subpath, and scoped zero-specificity CSS (`./style.css`).
2. **v1 Chart Scope**:
   - **Electronic Structure**: `BandStructureChart`, `DensityOfStatesChart`, `BandDosChart` (coupled).
   - **Phonon**: `PhononBandChart`, `PhononDosChart`, `PhononBandDosChart` (coupled, THz / cm⁻¹ unit switching).
   - **Mechanical (2D In-Plane Polar)**: `YoungsModulusChart`, `PoissonsRatioChart`, `ShearModulusChart`, `MechanicalPolarChart`, `MechanicalPolarGroup` (Plotly `scatterpolar` with signed auxetic dashed-segment handling and `C_ij` stiffness derivation).
   - **Optical (Linear)**: `AbsorptionSpectrumChart`, `OpticalAnisotropyChart`, `OpticalSpectrumGroup` (eV / nm unit switching, synced X-range zoom & dynamic visible Y-rescaling).
   - **Phase Diagrams**: `BinaryPhaseDiagram` (2D), `TernaryPhaseDiagram2D` (2D planar), `TernaryPhaseDiagram3D` (3D prism), `QuaternaryPhaseDiagram3D` (3D tetrahedron), and `PhaseDiagram` (unified switcher with Ternary 2D/3D toggle).
   - _Explicitly excluded from v1_: dielectric function plots, nonlinear optics (SHG / shift current), portal analytics bar charts, and static PNG preview grids.
3. **Unified Dual-Engine Strategy**:
   - **Plotly.js** for all 2D & polar & ternary-2D plots (`scatter`, `scattergl`, `scatterpolar`, `scatterternary`).
   - **Three.js** for 3D multicomponent phase diagrams (Ternary 3D prism & Quaternary 3D tetrahedron).
   - **No Recharts, no `react-plotly.js`, no AntD, no `@lobehub/ui`, no Tailwind, no `lucide-react`**.
4. **Compatibility Matrix**:
   - React: `react >=19 <20`, `react-dom >=19 <20`.
   - Plotly: `plotly.js >=2.20.0 <5.0.0` (**optional peerDependency**).
   - Three.js: `three >=0.152.0 <0.195.0` (**optional peerDependency**).
   - Plotly runtime can be auto-loaded via modular `plotly.js/lib/*` subpaths OR injected via `<MatsciPlotProvider plotly={Plotly} />` / component `plotly` prop (supporting `plotly.js-dist-min`, custom partial bundles, etc.).
5. **Standalone + Linked Dual-Layer Architecture**:
   - Every chart works standalone with controlled or uncontrolled props.
   - Ready-to-use composite components (`BandDosChart`, `PhononBandDosChart`, `OpticalSpectrumGroup`, `MechanicalPolarGroup`, `PhaseDiagram`) provide tight out-of-the-box linkage (single-canvas pixel-aligned Band+DOS, synced optical X-axis, synced polar angle cursor).
   - Lightweight Sync Context Providers (`EnergyRangeSyncProvider`, `OpticalSyncProvider`, `MechanicalAngleSyncProvider`, `PhaseDiagramSyncProvider`) let independent chart components synchronize across arbitrary custom page layouts.
6. **Canonical Data Schemas + Adapters**:
   - Chart components accept clean, versioned, strictly typed **Canonical Data Schemas** documented in TypeScript and JSON Schema Draft 2020-12 (`./schemas/*.schema.json`), with lightweight dev-mode schema validation warnings.
   - Raw backend/pymatgen dialects (`ml2ddb-cloud`, `pymatgen`, tabular CSV/JSON, 2D/3D `C_ij` stiffness matrices) are converted via pure functions in `@zetamat-ai/matsci-plot-kit/adapters`.
7. **Theme, i18n, and Headless-Friendly Controls**:
   - Global `<MatsciPlotProvider>` with built-in `en` / `zh-CN` dictionaries, extensible custom locales, and a single clean `DEFAULT_THEME` fully customizable via partial semantic tokens (`theme?: Partial<MatsciPlotThemeTokens>`) and scoped `--mpk-*` CSS variables (hosts own light/dark/brand palettes).
   - A single semantic token model drives CSS custom properties (`--mpk-*`), Plotly layout/traces, and Three.js scenes/labels/export canvases.
   - Lightweight zero-dependency built-in controls (`@base-ui/react` + inline SVG + `data-slot` hooks), fully toggleable (`showControls`), replaceable via slots (`toolbarSlot`, `headerExtra`), and controllable imperatively via React 19 refs (`exportPng`, `exportSvg`, `resetView`).

---

## 2. Subpath Export Map

| Subpath                                        | Contents                                                                                                                                       | Peer Engine Needed      |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `@zetamat-ai/matsci-plot-kit`                  | Full root re-export                                                                                                                            | Optional Plotly / Three |
| `@zetamat-ai/matsci-plot-kit/core`             | Framework-agnostic theme tokens, i18n, schemas, validators, math helpers, `ThreeSceneEngine`, Plotly loader                                    | None / Optional         |
| `@zetamat-ai/matsci-plot-kit/plotly`           | React 19 `PlotlyHost`, Plotly lazy loader, trace batching & WebGL threshold utils                                                              | `plotly.js`             |
| `@zetamat-ai/matsci-plot-kit/three`            | React 19 `ThreeHost`, `ThreeSceneEngine`, Three.js compat & disposal helpers                                                                   | `three`                 |
| `@zetamat-ai/matsci-plot-kit/schemas`          | Canonical TS data interfaces, runtime validators, JSON Schema generators                                                                       | None                    |
| `@zetamat-ai/matsci-plot-kit/electronic`       | `BandStructureChart`, `DensityOfStatesChart`, `BandDosChart`, `EnergyRangeSyncProvider`                                                        | `plotly.js`             |
| `@zetamat-ai/matsci-plot-kit/phonon`           | `PhononBandChart`, `PhononDosChart`, `PhononBandDosChart`, `EnergyRangeSyncProvider`                                                           | `plotly.js`             |
| `@zetamat-ai/matsci-plot-kit/mechanical`       | `MechanicalPolarChart`, `YoungsModulusChart`, `PoissonsRatioChart`, `ShearModulusChart`, `MechanicalPolarGroup`, `MechanicalAngleSyncProvider` | `plotly.js`             |
| `@zetamat-ai/matsci-plot-kit/optical`          | `AbsorptionSpectrumChart`, `OpticalAnisotropyChart`, `OpticalSpectrumGroup`, `OpticalSyncProvider`                                             | `plotly.js`             |
| `@zetamat-ai/matsci-plot-kit/phase-diagram`    | Unified `PhaseDiagram`, `BinaryPhaseDiagram`, `TernaryPhaseDiagram2D/3D`, `QuaternaryPhaseDiagram3D`, `PhaseDiagramSyncProvider`               | `plotly.js` + `three`   |
| `@zetamat-ai/matsci-plot-kit/phase-diagram/2d` | `BinaryPhaseDiagram`, `TernaryPhaseDiagram2D`                                                                                                  | `plotly.js` only        |
| `@zetamat-ai/matsci-plot-kit/phase-diagram/3d` | `TernaryPhaseDiagram3D`, `QuaternaryPhaseDiagram3D`                                                                                            | `three` only            |
| `@zetamat-ai/matsci-plot-kit/adapters`         | Pure adapters for `ml2ddb-cloud`, `pymatgen`, CSV rows, and `C_ij` compliance tensor math                                                      | None                    |
| `@zetamat-ai/matsci-plot-kit/style.css`        | Scoped stylesheet (`:where(.mpk-theme, .mpk-root)`)                                                                                            | None                    |
| `@zetamat-ai/matsci-plot-kit/llms.txt`         | Concise AI-agent guide                                                                                                                         | None                    |
| `@zetamat-ai/matsci-plot-kit/SKILL.md`         | Consumer AI-agent integration skill                                                                                                            | None                    |
| `@zetamat-ai/matsci-plot-kit/schemas/*.json`   | JSON Schema Draft 2020-12 per chart domain                                                                                                     | None                    |

---

## 3. Performance Architecture & Optimization Mandates

Directly addressing bottlenecks audited in `ml2ddb-frontend` and `ml2ddb-cloud`:

### Plotly Host & 2D Charts

1. **No `react-plotly.js`**: Direct `Plotly.react` + `Plotly.relayout` + `Plotly.Plots.resize` + `Plotly.purge` inside `PlotlyHost`, eliminating React version conflicts and class-component overhead.
2. **Container-Aware Resize**: `use-resize-observer` (v10) coalesced through `requestAnimationFrame` replaces window-only resize listeners.
3. **Zero Spurious Redraws**: Structural config comparison + ref-stabilized event handlers prevent `Plotly.react` on every keystroke in range inputs. Never remount via `key={unit}` when switching `eV ↔ nm` or `THz ↔ cm⁻¹`.
4. **Trace Batching with `null` Separators**: Band/phonon curves sharing a legend group (e.g. Spin Up, Spin Down, Band A/B) are merged into 1–2 `null`-separated traces instead of `bands × segments` (300+ SVG `<g>` nodes → 1–2 traces).
5. **Automatic WebGL (`scattergl`) Threshold**: Large point/curve payloads (e.g. > 5,000 points in binary phase diagrams or dense band/optical datasets) automatically upgrade to `scattergl` (configurable via `webglThreshold`).
6. **Zero Stack-Overflow Array Scans**: Iterative min/max loops replace `Math.min(...arr)` / `Math.max(...arr)` spreads on large datasets (up to 200,000 raw backend points).

### Three.js Host & 3D Phase Diagrams

1. **Persistent WebGL Context Across State Updates**: Toggling status filters, changing energy ranges, changing theme, or updating selection mutates visibility/attributes/uniforms **in place** — never tearing down `WebGLRenderer` or resetting `OrbitControls`.
2. **On-Demand Render Loop + Visibility Auto-Pause**: Renders only on camera damping, resize, or dirty state; pauses automatically via `IntersectionObserver` + `document.visibilitychange`.
3. **Zero Per-Frame Layout Reflow & GC Allocations**: Viewport dimensions are cached from `ResizeObserver` (eliminating per-frame `getBoundingClientRect()`); scratch `Vector3`/`Matrix4`/`Box3` buffers eliminate per-frame allocations.
4. **No Permanent `preserveDrawingBuffer: true`**: PNG export triggers a synchronous `renderNow()` immediately before `canvas.toDataURL()`, keeping normal interactive frames fast.
5. **Strict GPU Resource Disposal**: `markSharedThreeResource` + `disposeThreeHierarchy` disposes every scene-owned geometry, material, and texture (even when visible subsets are empty) plus `renderer.dispose()` and `forceContextLoss()` on unmount.
6. **Zero 60fps React Re-Renders on Hover**: Raycast hover updates mutate tooltip DOM position via refs or deduplicated hovered-ID state.

---

## 4. Implementation Roadmap

- **Phase 1 (Completed)**: Unified Vite+ toolchain (`vite-plus` / Vite 8 + Rolldown + `vp pack`/`tsdown` + Oxlint/Oxfmt + Vitest 5 + Storybook 11 + LightningCSS), `MatsciPlotProvider`, customizable semantic theme token engine + `--mpk-*` CSS variables, built-in `en`/`zh-CN` i18n, zero-dep UI primitives, canonical data schemas + runtime validators + JSON Schema Draft 2020-12 generators, `PlotlyHost` + lazy modular loader, `ThreeSceneEngine` + `ThreeHost`, Sync Providers, AI asset generator (`llms.txt`, `llms-full.txt`, `schemas/*.json`, `SKILL.md`, `rss.xml`), unit tests, and Foundation Storybook showcase.
- **Phase 2 (Completed)**: Electronic (`BandStructureChart`, `DensityOfStatesChart`, `BandDosChart`), Phonon (`PhononBandChart`, `PhononDosChart`, `PhononBandDosChart`), Mechanical (`MechanicalPolarChart`, `YoungsModulusChart`, `PoissonsRatioChart`, `ShearModulusChart`, `MechanicalPolarGroup`), Optical (`AbsorptionSpectrumChart`, `OpticalAnisotropyChart`, `OpticalSpectrumGroup`), plus corresponding `./adapters` and interactive Storybook stories.
- **Phase 3 (Completed)**: Phase Diagrams (`BinaryPhaseDiagram`, `TernaryPhaseDiagram2D`, `TernaryPhaseDiagram3D`, `QuaternaryPhaseDiagram3D`, unified `PhaseDiagram`), `./adapters` for `ml2ddb-cloud` (`MaterialHullPlotView` + `PredictionHullPlotView`) and binary monotone-chain hull fallback, performance & 30-round Three.js resource disposal benchmark, transitive ESM engine isolation checker, and GitHub Actions CI + Storybook deploy workflows.
- **Phase 4 (Planned)**: Incremental migration of `ml2ddb-frontend` to `@zetamat-ai/matsci-plot-kit` (preserving all existing UX while unlocking customizable theming, container resize, PNG/SVG export, and performance fixes).
