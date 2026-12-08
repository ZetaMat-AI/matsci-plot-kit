# `@zetamat-ai/matsci-plot-kit` Agent Instructions

This repository builds `@zetamat-ai/matsci-plot-kit`, a React 19 scientific visualization component library for materials science built on Plotly.js (2D/polar/ternary) and Three.js (3D phase diagrams).

## Non-Negotiable Architecture Rules

1. **Zero Business / Heavy UI Dependencies**: Never import `antd`, `@lobehub/ui`, `tailwindcss`, `recharts`, `react-plotly.js`, or `lucide-react`. Use `@base-ui/react`, `clsx`, `use-resize-observer`, inline SVG icons (`src/primitives/Icons.tsx`), and scoped CSS (`:where(.mpk-theme, .mpk-root)`).
2. **Engine Isolation by Subpath**:
   - `./plotly`, `./electronic`, `./phonon`, `./mechanical`, `./optical`, and `./phase-diagram/2d` MUST NOT import `three`.
   - `./three` and `./phase-diagram/3d` MUST NOT import `plotly.js`.
   - `./core`, `./schemas`, and `./adapters` MUST NOT import React DOM components (keep framework-agnostic).
3. **Wide Peer Compatibility**:
   - React 19 (`>=19 <20`).
   - `plotly.js` (`>=2.20.0 <5.0.0`, optional peer): always go through `src/core/plotly/plotlyLoader.ts` or `<PlotlyHost />`; never register trace modules at module top-level without SSR guards.
   - `three` (`>=0.152.0 <0.195.0`, optional peer): always import controls from `three/examples/jsm/...` (not `three/addons/...`), use `src/core/three/threeCompat.ts` helpers, and dispose every non-shared GPU resource via `disposeThreeHierarchy`.
4. **Canonical Data First**:
   - Chart components accept ONLY canonical types from `src/schemas/*` and validate in dev mode via `warnInvalidSchema`.
   - Backend/pymatgen/CSV/tensor conversions live strictly in `src/adapters/*`.
   - Keep `src/schemas/jsonSchemas.ts` in sync with TypeScript schema interfaces and verified by Vitest contract tests.
5. **Theming & i18n**:
   - Never hardcode light-only colors or raw UI text in chart components. Resolve all colors from `MatsciPlotThemeTokens` and all copy from `MatsciPlotMessages` via `useMatsciPlot()`.
6. **AI-Agent Extraction Markers**:
   - `scripts/generate-agent-assets.mjs` extracts key TypeScript interfaces using `// @agent-extract-start:<id>` and `// @agent-extract-end:<id>` markers. Do not remove or duplicate marker IDs.

## Verification Commands

- Lint + Format (Oxlint & Oxfmt via Vite+): `pnpm exec vp check`
- Typecheck: `pnpm typecheck`
- Unit & schema contract tests (Vitest 5 via Vite+): `pnpm test`
- Library build (`vp pack` / Rolldown + tsdown) + agent asset sync: `pnpm build`
- Transitive ESM engine isolation audit: `pnpm check:isolation`
- Performance & 30-round Three.js lifecycle benchmark: `pnpm benchmark`
- Storybook 11 static build + site agent assets: `pnpm build-storybook`
- Full check: `pnpm check`
