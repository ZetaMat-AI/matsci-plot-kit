# `@zetamat-ai/matsci-viz-kit`

High-performance React 19 scientific visualization toolkit for materials science built on **Plotly.js** and **Three.js**, powered by **Vite+ (Vite 8 + Rolldown + Oxc + Vitest 5)**.

> Read in Chinese: [README.zh-CN.md](./README.zh-CN.md) | Architecture Spec: [docs/architecture-spec.md](./docs/architecture-spec.md)

## Highlights

- **Dual-Engine, Strictly Isolated Subpaths**: Plotly.js (`scatter`, `scattergl`, `scatterpolar`, `scatterternary`) for 2D/polar/ternary plots and Three.js for 3D multicomponent phase diagrams. Importing a 2D subpath never loads Three.js; importing a 3D subpath never loads Plotly.js.
- **Wide Peer Compatibility**: React 19 (`>=19 <20`), optional `plotly.js` (`>=2.20.0 <5.0.0`, or inject `plotly.js-dist-min` via Provider), optional `three` (`>=0.152.0 <0.195.0`). Zero `react-plotly.js`, Recharts, AntD, or Tailwind dependency.
- **Built-in i18n & Customizable Theming**: `<MatsciVizProvider locale="en" | "zh-CN" theme={partialTokens}>` drives scoped CSS variables (`--mvk-*`), Plotly layouts, and Three.js canvases from one customizable semantic token palette (no opinionated light/dark presets forced on hosts).
- **Standalone & Linked Composability**: Ready-to-use Sync Context Providers (`EnergyRangeSyncProvider`, `OpticalSyncProvider`, `MechanicalAngleSyncProvider`, `PhaseDiagramSyncProvider`) + controlled props.
- **Performance First**: Direct `Plotly.react` + `ResizeObserver` coalescing, `null`-separated trace batching, automatic `scattergl` WebGL fallback, persistent Three.js WebGL contexts with on-demand rendering, visibility auto-pause, on-demand PNG export (no permanent `preserveDrawingBuffer`), and strict GPU disposal.
- **AI-Agent Friendly**: Packaged `llms.txt`, consumer `SKILL.md`, and per-domain JSON Schema Draft 2020-12 files (`./schemas/*.schema.json`).

## Installation

```bash
pnpm add @zetamat-ai/matsci-viz-kit
# Install only the peer engine(s) you need:
pnpm add plotly.js
pnpm add three
```

Import the scoped stylesheet once in your app:

```tsx
import '@zetamat-ai/matsci-viz-kit/style.css';
```

## Quick Start

```tsx
import { MatsciVizProvider } from '@zetamat-ai/matsci-viz-kit';
import { PlotlyHost } from '@zetamat-ai/matsci-viz-kit/plotly';
import '@zetamat-ai/matsci-viz-kit/style.css';

export function Example() {
  return (
    <MatsciVizProvider locale="en" theme={{ primary: '#0f766e', bandPrimary: '#0f766e' }}>
      <PlotlyHost
        data={[{ type: 'scatter', mode: 'lines', x: [0, 1, 2], y: [-1, 0, 1.8] }]}
        layout={{ title: { text: 'Band Preview' } }}
      />
    </MatsciVizProvider>
  );
}
```

## Development

```bash
pnpm install
pnpm check            # Oxfmt + Oxlint + Vitest 5 + vp pack + agent assets
pnpm typecheck        # TypeScript strict check
pnpm storybook        # Storybook 11 dev server (EN/中文 toolbar & custom theme demo)
pnpm build-storybook  # Static Storybook + site agent assets
```
