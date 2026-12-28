import {
  shouldUseScatterGl,
  type PlotlyLayout,
  type PlotlyTrace,
  type PlotlyTraceModule,
} from '../../core/plotly';
import { createHoverCrosshairShape } from '../../core/plotly/usePlotlyHoverShape';
import type { MatsciPlotMessages } from '../../i18n/types';
import { EV_NM_CONVERSION_CONSTANT, type OpticalSpectrumData } from '../../schemas/optical';
import type { NumericRange } from '../../sync/EnergyRangeSyncProvider';
import type { OpticalAxisUnit } from '../../sync/OpticalSyncProvider';
import { themeToPlotlyBaseLayout } from '../../theme/resolveTheme';
import type { MatsciPlotThemeTokens } from '../../theme/types';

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

const preparedOpticalCache = new WeakMap<
  OpticalSpectrumData,
  Partial<Record<OpticalAxisUnit, PreparedOpticalSeries | null>>
>();

export function prepareOpticalPoints(
  data: OpticalSpectrumData | null | undefined,
  unit: OpticalAxisUnit,
): PreparedOpticalSeries | null {
  if (!data || data.points.length === 0) return null;

  let byUnit = preparedOpticalCache.get(data);
  if (byUnit && unit in byUnit) {
    return byUnit[unit] ?? null;
  }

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
      typeof pt.anisotropyRatio === 'number' && Number.isFinite(pt.anisotropyRatio)
        ? pt.anisotropyRatio
        : pt.anisotropyRatio === null
          ? null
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

  if (projected.length === 0) {
    if (!byUnit) {
      byUnit = {};
      preparedOpticalCache.set(data, byUnit);
    }
    byUnit[unit] = null;
    return null;
  }
  projected.sort((a, b) => a.x - b.x);

  const minX = projected[0].x;
  const maxX = projected[projected.length - 1].x;
  const fullXRange: NumericRange = [Math.floor(minX * 1000) / 1000, Math.ceil(maxX * 1000) / 1000];

  let defaultXRange: NumericRange = fullXRange;
  if (unit === 'nm') {
    const start = Math.max(minX, DEFAULT_NM_MIN);
    const end = Math.min(maxX, DEFAULT_NM_MAX);
    if (start < end) {
      defaultXRange = [Math.floor(start * 100) / 100, Math.ceil(end * 100) / 100];
    }
  } else {
    const end = Math.min(maxX, DEFAULT_EV_MAX);
    if (minX < end) {
      defaultXRange = [Math.floor(minX * 1000) / 1000, Math.ceil(end * 1000) / 1000];
    }
  }

  const result: PreparedOpticalSeries = { points: projected, fullXRange, defaultXRange };
  if (!byUnit) {
    byUnit = {};
    preparedOpticalCache.set(data, byUnit);
  }
  byUnit[unit] = result;
  return result;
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
  const scaleRef = Math.max(Math.abs(max), Math.abs(min));
  const span = Math.max(max - min, scaleRef * 0.1, 1e-12);
  const bottom = min >= 0 ? Math.max(0, min - span * 0.03) : min - span * 0.08;
  const top = max + span * 0.12;
  return [bottom, top];
}

export interface BuildOpticalPlotOptions {
  data: OpticalSpectrumData | null | undefined;
  unit: OpticalAxisUnit;
  theme: MatsciPlotThemeTokens;
  messages: MatsciPlotMessages;
  xRange?: NumericRange | null;
  hoverX?: number | null;
  webglThreshold?: number;
}

export interface BuiltOpticalPlot {
  traces: PlotlyTrace[];
  layout: PlotlyLayout;
  baseShapes: Record<string, unknown>[];
  modules: PlotlyTraceModule[];
  prepared: PreparedOpticalSeries | null;
}

function buildOpticalCommonLayout(
  unit: OpticalAxisUnit,
  activeXRange: NumericRange,
  yRange: NumericRange,
  yAxisTitle: string,
  shapes: Record<string, unknown>[],
  theme: MatsciPlotThemeTokens,
  messages: MatsciPlotMessages,
  useScientificExponent = false,
): PlotlyLayout {
  return {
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
      ...(useScientificExponent ? { exponentformat: 'e' } : {}),
      title: {
        text: yAxisTitle,
        font: { size: 13, color: theme.ink },
      },
    },
    shapes,
  };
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
      baseShapes: [],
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

  const baseShapes: Record<string, unknown>[] = [];
  const shapes =
    typeof hoverX === 'number' && Number.isFinite(hoverX)
      ? [createHoverCrosshairShape('x', hoverX, theme.accent, 1.25)]
      : baseShapes;

  return {
    traces,
    layout: buildOpticalCommonLayout(
      unit,
      activeXRange,
      yRange,
      yAxisTitle,
      shapes,
      theme,
      messages,
      true,
    ),
    baseShapes,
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
      baseShapes: [],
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

  const baseShapes: Record<string, unknown>[] = [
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
  const shapes =
    typeof hoverX === 'number' && Number.isFinite(hoverX)
      ? [...baseShapes, createHoverCrosshairShape('x', hoverX, theme.accent, 1.25)]
      : baseShapes;

  return {
    traces,
    layout: buildOpticalCommonLayout(
      unit,
      activeXRange,
      yRange,
      messages.optical.anisotropyAxis,
      shapes,
      theme,
      messages,
    ),
    baseShapes,
    modules: useGl ? ['scatter', 'scattergl'] : ['scatter'],
    prepared,
  };
}

export { extractHoverXValue, extractRelayoutXRange } from '../../core/plotly/plotlyEvents';
