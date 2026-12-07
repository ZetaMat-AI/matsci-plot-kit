# matsci-viz-kit

Typed React 19 chart components for materials-science data. The package is split into reusable visual primitives, domain chart components, and payload normalizers so an application can own its data fetching and page layout.

## Stack

- React 19
- Vite 8 with the built-in Rolldown pipeline
- TypeScript 7
- Recharts 3
- Plotly.js 4 + `react-plotly.js` for scientific plots
- Storybook 10 with `@storybook/react-vite`

## Development

```bash
pnpm install
pnpm storybook
```

Open `http://localhost:6006` to browse the component stories. Build the static Storybook site with `pnpm build-storybook`.

## Package usage

```tsx
import {
  ScientificChart,
  normalizeBandStructureData,
  normalizeDensityOfStatesData,
} from 'matsci-viz-kit';
import 'matsci-viz-kit/styles.css';

const band = normalizeBandStructureData(apiResponse.band_structure);
const dos = normalizeDensityOfStatesData(apiResponse.dos);

export function ElectronicStructure() {
  return <ScientificChart band={band} dos={dos} />;
}
```

## Component map

| Area                 | Components                                                                   |
| -------------------- | ---------------------------------------------------------------------------- |
| Electronic structure | `BandStructureChart`, `DensityOfStatesChart`, `ScientificChart`              |
| Phonons              | `PhononBandChart`                                                            |
| Mechanics            | `MechanicalPolarChart`, `MechanicalPropertyCharts`                           |
| Optics               | `AbsorptionSpectrumChart`, `DielectricFunctionChart`, `OpticalSpectrumChart` |
| Shared UI            | `ChartCard`, `ChartLegend`, `ChartEmptyState`, `MetricCard`, `MetricGrid`    |

The package does not make network requests or depend on the `ml2ddb` service layer. Use the exported `normalize*` functions to adapt common API payload shapes, or pass the normalized public data types directly.

## Plotly interaction model

`ScientificChart`, `BandStructureChart`, `DensityOfStatesChart`, and `PhononBandChart` use Plotly traces. The scientific composite uses two Plotly axes with a shared Y range:

- drag over a region to zoom with Plotly's box zoom;
- double-click to restore the default range;
- band and DOS Y axes stay linked after zooming;
- DOS is rendered as continuous `scatter` lines, with one trace per total or projected series.

The Plotly packages are peer dependencies, so the consuming application owns their version and bundle policy. Install them alongside the kit:

```bash
pnpm add matsci-viz-kit plotly.js react-plotly.js
```
