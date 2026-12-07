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

- `@zetamat-ai/matsci-viz-kit/electronic` — Band structure, DOS, coupled Band+DOS, `EnergyRangeSyncProvider` (Plotly only)
- `@zetamat-ai/matsci-viz-kit/phonon` — Phonon dispersion, Phonon DOS, coupled Phonon Band+DOS (Plotly only)
- `@zetamat-ai/matsci-viz-kit/mechanical` — Young's modulus, Poisson's ratio, Shear modulus 2D polar charts, `MechanicalAngleSyncProvider` (Plotly only)
- `@zetamat-ai/matsci-viz-kit/optical` — Absorption spectrum, Optical anisotropy, `OpticalSyncProvider` (Plotly only)
- `@zetamat-ai/matsci-viz-kit/phase-diagram/2d` — Binary 2D & Ternary 2D phase diagrams (Plotly only)
- `@zetamat-ai/matsci-viz-kit/phase-diagram/3d` — Ternary 3D & Quaternary 3D phase diagrams (Three.js only)
- `@zetamat-ai/matsci-viz-kit/phase-diagram` — Unified auto-switching `PhaseDiagram` (Plotly + Three.js)
- `@zetamat-ai/matsci-viz-kit/adapters` — Pure data adapters (`ml2ddb-cloud`, `pymatgen`, `C_ij` stiffness tensor derivation)
- `@zetamat-ai/matsci-viz-kit/schemas` — Canonical TypeScript interfaces, runtime validators, JSON Schemas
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

## Data Contracts & Machine-Readable Schemas

All chart components expect canonical data matching the packaged JSON Schemas:

- `@zetamat-ai/matsci-viz-kit/schemas/electronic.schema.json`
- `@zetamat-ai/matsci-viz-kit/schemas/phonon.schema.json`
- `@zetamat-ai/matsci-viz-kit/schemas/mechanical.schema.json`
- `@zetamat-ai/matsci-viz-kit/schemas/optical.schema.json`
- `@zetamat-ai/matsci-viz-kit/schemas/phase-diagram.schema.json`
- `@zetamat-ai/matsci-viz-kit/schemas/all.schema.json`

When feeding raw API / pymatgen payloads, convert them first using `@zetamat-ai/matsci-viz-kit/adapters` instead of passing raw server DTOs directly into chart components.
