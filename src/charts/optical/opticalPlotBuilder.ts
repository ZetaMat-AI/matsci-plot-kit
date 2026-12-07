import {
  shouldUseScatterGl,
  type PlotlyLayout,
  type PlotlyTrace,
  type PlotlyTraceModule,
} from '../../core/plotly';
import type { MatsciVizMessages } from '../../i18n/types';
import { EV_NM_CONVERSION_CONSTANT, type OpticalSpectrumData } from '../../schemas/optical';
import type { NumericRange } from '../../sync/EnergyRangeSyncProvider';
import type { OpticalAxisUnit } from '../../sync/OpticalSyncProvider';
import { themeToPlotlyBaseLayout } from '../../theme/resolveTheme';
import type { MatsciVizThemeTokens } from '../../theme/types';

export const DEFAULT_EV_MAX = 10;
export const DEFAULT_NM_MIN = 150;
export const DEFAULT_NM_MAX = 1500;
export const MAX_DISPLAY_NM = 2500;

export interface PreparedOpticalPoint {
  x: number;
  energyEv: number;
  wavelengthNm: number | null;
  absorbX: number | null;
  absorbY: number | null;
  anisotropyRatio: number | null;
}

export interface PreparedOpticalSeries {
  points: PreparedOpticalPoint[];
  fullXRange: NumericRange;
  defaultXRange: NumericRange;
}

export function prepareOpticalPoints(
  data: OpticalSpectrumData | null | undefined,
  unit: OpticalAxisUnit,
): PreparedOpticalSeries | null {
  if (!data || data.points.length === 0) return null;

  const projected: PreparedOpticalPoint[] = [];
  for (const pt of data.points) {
    if (!Number.isFinite(pt.energyEv)) continue;
    const wavelengthNm =
      typeof pt.wavelengthNm === 'number' && Number.isFinite(pt.wavelengthNm) && pt.wavelengthNm > 0
        ? pt.wavelengthNm
        : pt.energyEv > 0
          ? EV_NM_CONVERSION_CONSTANT / pt.energyEv
          : null;

    const x = unit === 'nm' ? wavelengthNm : pt.energyEv;
    if (x === null || !Number.isFinite(x)) continue;
    if (unit === 'nm' && (x <= 0 || x > MAX_DISPLAY_NM)) continue;

    const anisotropyRatio =
      pt.anisotropyRatio !== undefined
        ? pt.anisotropyRatio
        : pt.absorbX !== null && pt.absorbY !== null && Math.abs(pt.absorbY) > 1e-12
          ? pt.absorbX / pt.absorbY
          : null;

    projected.push({
      x,
      energyEv: pt.energyEv,
      wavelengthNm,
      absorbX: pt.absorbX,
      absorbY: pt.absorbY,
      anisotropyRatio,
    });
  }

  if (projected.length === 0) return null;
  projected.sort((a, b) => a.x - b.x);

  const minX = projected[0].x;
  const maxX = projected[projected.length - 1].x;
  const fullXRange: NumericRange = [Number(minX.toFixed(3)), Number(maxX.toFixed(3))];

  let defaultXRange: NumericRange = fullXRange;
  if (unit === 'nm') {
    const start = Math.max(minX, DEFAULT_NM_MIN);
    const end = Math.min(maxX, DEFAULT_NM_MAX);
    if (start < end) {
      defaultXRange = [Number(start.toFixed(2)), Number(end.toFixed(2))];
    }
  } else {
    const end = Math.min(maxX, DEFAULT_EV_MAX);
    if (minX < end) {
      defaultXRange = [Number(minX.toFixed(3)), Number(end.toFixed(3))];
    }
  }

  return { points: projected, fullXRange, defaultXRange };
}

export function computeVisibleOpticalYRange(
  points: readonly PreparedOpticalPoint[],
  xRange: NumericRange,
  accessor: (pt: PreparedOpticalPoint) => Array<number | null>,
): NumericRange {
  const xMin = Math.min(xRange[0], xRange[1]);
  const xMax = Math.max(xRange[0], xRange[1]);

  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const pt of points) {
    if (pt.x < xMin || pt.x > xMax) continue;
    for (const value of accessor(pt)) {
      if (typeof value === 'number' && Number.isFinite(value)) {
        if (value < min) min = value;
        if (value > max) max = value;
      }
    }
  }
  if (min > max) return [0, 1];
  const span = Math.max(max - min, Math.abs(max) * 0.1, 0.1);
  const bottom = min >= 0 ? Math.max(0, min - span * 0.03) : min - span * 0.08;
  const top = max + span * 0.12;
  return [Number(bottom.toFixed(4)), Number(top.toFixed(4))];
}

export interface BuildOpticalPlotOptions {
  data: OpticalSpectrumData | null | undefined;
  unit: OpticalAxisUnit;
  theme: MatsciVizThemeTokens;
  messages: MatsciVizMessages;
  xRange?: NumericRange | null;
  hoverX?: number | null;
  webglThreshold?: number;
}

export interface BuiltOpticalPlot {
  traces: PlotlyTrace[];
  layout: PlotlyLayout;
  modules: PlotlyTraceModule[];
  prepared: PreparedOpticalSeries | null;
}

export function buildOpticalAbsorptionPlot({
  data,
  unit,
  theme,
  messages,
  xRange,
  hoverX,
  webglThreshold,
}: BuildOpticalPlotOptions): BuiltOpticalPlot {
  const prepared = prepareOpticalPoints(data, unit);
  if (!prepared) {
    return {
      traces: [],
      layout: themeToPlotlyBaseLayout(theme),
      modules: ['scatter'],
      prepared: null,
    };
  }

  const activeXRange = xRange ?? prepared.defaultXRange;
  const xs = prepared.points.map((pt) => pt.x);
  const ysX = prepared.points.map((pt) => pt.absorbX);
  const ysY = prepared.points.map((pt) => pt.absorbY);
  const useGl = shouldUseScatterGl(xs.length * 2, webglThreshold);
  const traceType = useGl ? 'scattergl' : 'scatter';
  const unitSuffix = unit === 'nm' ? ' nm' : ' eV';

  const traces: PlotlyTrace[] = [
    {
      type: traceType,
      mode: 'lines',
      name: messages.optical.absorptionX,
      x: xs,
      y: ysX,
      line: { color: theme.seriesPalette[0] ?? '#2563eb', width: 2 },
      hovertemplate: `%{y:.4g}<extra>${messages.optical.absorptionX}</extra>`,
      connectgaps: false,
    },
    {
      type: traceType,
      mode: 'lines',
      name: messages.optical.absorptionY,
      x: xs,
      y: ysY,
      line: { color: theme.seriesPalette[1] ?? '#dc2626', width: 2 },
      hovertemplate: `%{y:.4g}<extra>${messages.optical.absorptionY}</extra>`,
      connectgaps: false,
    },
  ];

  const yRange = computeVisibleOpticalYRange(prepared.points, activeXRange, (pt) => [
    pt.absorbX,
    pt.absorbY,
  ]);
  const yAxisTitle = data?.absorptionUnit
    ? `${messages.optical.absorptionAxis} (${data.absorptionUnit})`
    : messages.optical.absorptionAxis;

  const shapes: Array<Record<string, unknown>> = [];
  if (typeof hoverX === 'number' && Number.isFinite(hoverX)) {
    shapes.push({
      type: 'line',
      xref: 'x',
      yref: 'paper',
      x0: hoverX,
      x1: hoverX,
      y0: 0,
      y1: 1,
      line: { color: theme.accent, width: 1.25, dash: 'dot' },
      layer: 'above',
    });
  }

  const layout: PlotlyLayout = {
    ...themeToPlotlyBaseLayout(theme),
    margin: { t: 34, r: 18, b: 48, l: 64 },
    hovermode: 'x unified',
    dragmode: 'zoom',
    showlegend: true,
    legend: {
      orientation: 'h',
      x: 0,
      y: 1.03,
      xanchor: 'left',
      yanchor: 'bottom',
      bgcolor: 'transparent',
      borderwidth: 0,
      font: { size: 12, color: theme.inkMuted },
    },
    xaxis: {
      showline: true,
      mirror: true,
      linecolor: theme.axis,
      gridcolor: theme.grid,
      tickfont: { color: theme.inkMuted, size: 12 },
      ticksuffix: unit === 'nm' ? '' : undefined,
      hoverformat: unit === 'nm' ? '.1f' : '.3f',
      range: [activeXRange[0], activeXRange[1]],
      title: {
        text: unit === 'nm' ? messages.optical.wavelengthAxis : messages.optical.photonEnergyAxis,
        font: { size: 13, color: theme.ink },
      },
    },
    yaxis: {
      showline: true,
      mirror: true,
      linecolor: theme.axis,
      gridcolor: theme.grid,
      tickfont: { color: theme.inkMuted, size: 12 },
      range: [yRange[0], yRange[1]],
      title: {
        text: yAxisTitle,
        font: { size: 13, color: theme.ink },
      },
    },
    shapes,
    meta: { unitSuffix },
  };

  return {
    traces,
    layout,
    modules: useGl ? ['scatter', 'scattergl'] : ['scatter'],
    prepared,
  };
}

export function buildOpticalAnisotropyPlot({
  data,
  unit,
  theme,
  messages,
  xRange,
  hoverX,
  webglThreshold,
}: BuildOpticalPlotOptions): BuiltOpticalPlot {
  const prepared = prepareOpticalPoints(data, unit);
  if (!prepared || !prepared.points.some((pt) => pt.anisotropyRatio !== null)) {
    return {
      traces: [],
      layout: themeToPlotlyBaseLayout(theme),
      modules: ['scatter'],
      prepared: null,
    };
  }

  const activeXRange = xRange ?? prepared.defaultXRange;
  const xs = prepared.points.map((pt) => pt.x);
  const ys = prepared.points.map((pt) => pt.anisotropyRatio);
  const useGl = shouldUseScatterGl(xs.length, webglThreshold);
  const traceType = useGl ? 'scattergl' : 'scatter';

  const traces: PlotlyTrace[] = [
    {
      type: traceType,
      mode: 'lines',
      name: messages.optical.anisotropyRatio,
      x: xs,
      y: ys,
      line: { color: theme.accent, width: 2 },
      hovertemplate: `%{y:.4f}<extra>${messages.optical.anisotropyRatio}</extra>`,
      connectgaps: false,
      showlegend: true,
    },
  ];

  const yRange = computeVisibleOpticalYRange(prepared.points, activeXRange, (pt) => [
    pt.anisotropyRatio,
  ]);

  const shapes: Array<Record<string, unknown>> = [
    {
      type: 'line',
      xref: 'paper',
      yref: 'y',
      x0: 0,
      x1: 1,
      y0: 1,
      y1: 1,
      line: { color: theme.axis, width: 1, dash: 'dot' },
      opacity: 0.45,
      layer: 'below',
    },
  ];

  if (typeof hoverX === 'number' && Number.isFinite(hoverX)) {
    shapes.push({
      type: 'line',
      xref: 'x',
      yref: 'paper',
      x0: hoverX,
      x1: hoverX,
      y0: 0,
      y1: 1,
      line: { color: theme.accent, width: 1.25, dash: 'dot' },
      layer: 'above',
    });
  }

  const layout: PlotlyLayout = {
    ...themeToPlotlyBaseLayout(theme),
    margin: { t: 34, r: 18, b: 48, l: 64 },
    hovermode: 'x unified',
    dragmode: 'zoom',
    showlegend: true,
    legend: {
      orientation: 'h',
      x: 0,
      y: 1.03,
      xanchor: 'left',
      yanchor: 'bottom',
      bgcolor: 'transparent',
      borderwidth: 0,
      font: { size: 12, color: theme.inkMuted },
    },
    xaxis: {
      showline: true,
      mirror: true,
      linecolor: theme.axis,
      gridcolor: theme.grid,
      tickfont: { color: theme.inkMuted, size: 12 },
      hoverformat: unit === 'nm' ? '.1f' : '.3f',
      range: [activeXRange[0], activeXRange[1]],
      title: {
        text: unit === 'nm' ? messages.optical.wavelengthAxis : messages.optical.photonEnergyAxis,
        font: { size: 13, color: theme.ink },
      },
    },
    yaxis: {
      showline: true,
      mirror: true,
      linecolor: theme.axis,
      gridcolor: theme.grid,
      tickfont: { color: theme.inkMuted, size: 12 },
      range: [yRange[0], yRange[1]],
      title: {
        text: messages.optical.anisotropyAxis,
        font: { size: 13, color: theme.ink },
      },
    },
    shapes,
  };

  return {
    traces,
    layout,
    modules: useGl ? ['scatter', 'scattergl'] : ['scatter'],
    prepared,
  };
}

export function extractRelayoutXRange(
  event: Readonly<Record<string, unknown>>,
): NumericRange | 'reset' | null {
  if (event['xaxis.autorange'] === true) return 'reset';
  const nested = event.xaxis;
  if (nested && typeof nested === 'object' && 'range' in nested) {
    const range = (nested as { range?: unknown }).range;
    if (Array.isArray(range) && range.length >= 2) {
      const min = Number(range[0]);
      const max = Number(range[1]);
      if (Number.isFinite(min) && Number.isFinite(max) && min < max) {
        return [min, max];
      }
    }
  }
  const r0 = event['xaxis.range[0]'];
  const r1 = event['xaxis.range[1]'];
  if (r0 !== undefined && r1 !== undefined) {
    const min = Number(r0);
    const max = Number(r1);
    if (Number.isFinite(min) && Number.isFinite(max) && min < max) {
      return [min, max];
    }
  }
  return null;
}

export function extractHoverXValue(event: Readonly<Record<string, unknown>>): number | null {
  const points = event.points;
  if (!Array.isArray(points) || points.length === 0) return null;
  const first = points[0] as { x?: unknown } | undefined;
  const value = typeof first?.x === 'number' ? first.x : Number(first?.x);
  return Number.isFinite(value) ? value : null;
}
