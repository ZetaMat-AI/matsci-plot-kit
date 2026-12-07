import {
  batchLineSeriesWithNullGaps,
  computeFiniteBounds,
  shouldUseScatterGl,
  type PlotlyLayout,
  type PlotlyTrace,
  type PlotlyTraceModule,
} from '../../core/plotly';
import type { MatsciVizMessages } from '../../i18n/types';
import type { BandSeries, BandStructureData, DensityOfStatesData } from '../../schemas/electronic';
import type { NumericRange } from '../../sync/EnergyRangeSyncProvider';
import { themeToPlotlyBaseLayout } from '../../theme/resolveTheme';
import type { MatsciVizThemeTokens } from '../../theme/types';

export type ElectronicBandChannelKey = 'band' | 'spin-up' | 'spin-down' | 'band-a' | 'band-b';

export interface ElectronicBandLegendItem {
  key: ElectronicBandChannelKey;
  label: string;
  color: string;
  dashed?: boolean;
}

const DEFAULT_ENERGY_WINDOW: NumericRange = [-4, 4];

export function resolveBandChannelKey(
  series: BandSeries,
  band: BandStructureData,
): ElectronicBandChannelKey {
  if (band.socSplit || series.socGroup) {
    return series.socGroup === 'bandB' ? 'band-b' : 'band-a';
  }
  if (band.spinPolarized || series.spin === 'down') {
    return series.spin === 'down' ? 'spin-down' : 'spin-up';
  }
  return 'band';
}

export function getElectronicBandLegendItems(
  band: BandStructureData | null | undefined,
  theme: MatsciVizThemeTokens,
  messages: MatsciVizMessages,
): ElectronicBandLegendItem[] {
  if (!band || band.series.length === 0) return [];
  const present = new Set<ElectronicBandChannelKey>();
  for (const s of band.series) {
    present.add(resolveBandChannelKey(s, band));
  }

  const ordered: ElectronicBandLegendItem[] = [];
  if (present.has('band-a')) {
    ordered.push({
      key: 'band-a',
      label: messages.electronic.bandA,
      color: theme.socBandA,
    });
  }
  if (present.has('band-b')) {
    ordered.push({
      key: 'band-b',
      label: messages.electronic.bandB,
      color: theme.socBandB,
    });
  }
  if (present.has('spin-up')) {
    ordered.push({
      key: 'spin-up',
      label: messages.electronic.spinUp,
      color: theme.spinUp,
    });
  }
  if (present.has('spin-down')) {
    ordered.push({
      key: 'spin-down',
      label: messages.electronic.spinDown,
      color: theme.spinDown,
      dashed: true,
    });
  }
  if (present.has('band')) {
    ordered.push({
      key: 'band',
      label: messages.electronic.band,
      color: theme.bandPrimary,
    });
  }
  return ordered;
}

export function computeDefaultElectronicEnergyRange(
  band?: BandStructureData | null,
  dos?: DensityOfStatesData | null,
): NumericRange {
  if (
    band &&
    typeof band.bandGap === 'number' &&
    Number.isFinite(band.bandGap) &&
    band.bandGap > 0
  ) {
    return [-2, Number((band.bandGap + 2).toFixed(3))];
  }

  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  if (band) {
    for (const s of band.series) {
      const bounds = computeFiniteBounds(s.values);
      if (bounds) {
        if (bounds[0] < min) min = bounds[0];
        if (bounds[1] > max) max = bounds[1];
      }
    }
  }
  if (dos) {
    const bounds = computeFiniteBounds(dos.energies);
    if (bounds) {
      if (bounds[0] < min) min = bounds[0];
      if (bounds[1] > max) max = bounds[1];
    }
  }
  if (min > max) return DEFAULT_ENERGY_WINDOW;

  const clampedMin = Math.max(min, -6);
  const clampedMax = Math.min(max, 6);
  if (clampedMin < clampedMax) {
    return [Number(clampedMin.toFixed(2)), Number(clampedMax.toFixed(2))];
  }
  return [Number(min.toFixed(2)), Number(max.toFixed(2))];
}

/**
 * Computes a clean DOS X-axis range restricted to the visible energy window using
 * 98th-percentile capping to prevent isolated van Hove spikes from flattening the plot.
 */
export function computeVisibleDosXRange(
  dos: DensityOfStatesData | null | undefined,
  yRange?: NumericRange | null,
): NumericRange {
  if (!dos || dos.energies.length === 0 || dos.series.length === 0) {
    return [0, 1];
  }
  const absValues: number[] = [];
  let hasNegative = false;
  const yMin = yRange ? Math.min(yRange[0], yRange[1]) : Number.NEGATIVE_INFINITY;
  const yMax = yRange ? Math.max(yRange[0], yRange[1]) : Number.POSITIVE_INFINITY;

  for (const series of dos.series) {
    const len = Math.min(dos.energies.length, series.values.length);
    for (let i = 0; i < len; i += 1) {
      const energy = dos.energies[i];
      const val = series.values[i];
      if (energy < yMin || energy > yMax) continue;
      if (typeof val === 'number' && Number.isFinite(val)) {
        if (val < -1e-9) hasNegative = true;
        absValues.push(Math.abs(val));
      }
    }
  }

  if (absValues.length === 0) return [0, 1];
  absValues.sort((a, b) => a - b);
  const p98Index = Math.min(absValues.length - 1, Math.floor(absValues.length * 0.98));
  const peak = Math.max(absValues[p98Index], absValues[absValues.length - 1] * 0.65, 0.1);
  const extent = Number((peak * 1.08).toFixed(4));
  return hasNegative ? [-extent, extent] : [0, extent];
}

export interface BuildElectronicPlotOptions {
  band?: BandStructureData | null;
  dos?: DensityOfStatesData | null;
  theme: MatsciVizThemeTokens;
  messages: MatsciVizMessages;
  yRange?: NumericRange | null;
  hoverEnergy?: number | null;
  hiddenChannels?: ReadonlySet<ElectronicBandChannelKey>;
  showBandEdgeMarkers?: boolean;
  showFermiLine?: boolean;
  /** Render Y-axis tick labels and axis title. Set false on a side-by-side linked DOS panel. */
  showYAxisLabels?: boolean;
  webglThreshold?: number;
}

export interface BuiltElectronicPlot {
  traces: PlotlyTrace[];
  layout: PlotlyLayout;
  modules: PlotlyTraceModule[];
  defaultYRange: NumericRange;
}

export function buildElectronicPlot({
  band,
  dos,
  theme,
  messages,
  yRange,
  hoverEnergy,
  hiddenChannels,
  showBandEdgeMarkers = true,
  showFermiLine = true,
  showYAxisLabels = true,
  webglThreshold,
}: BuildElectronicPlotOptions): BuiltElectronicPlot {
  const hasBand = Boolean(band && band.kDistances.length > 0 && band.series.length > 0);
  const hasDos = Boolean(dos && dos.energies.length > 0 && dos.series.length > 0);
  const hasBoth = hasBand && hasDos;
  const defaultYRange = computeDefaultElectronicEnergyRange(band, dos);
  const activeYRange = yRange ?? defaultYRange;

  const traces: PlotlyTrace[] = [];
  let usesWebGL = false;

  // 1. Electronic band traces — batched into 1 trace per legend channel with null separators!
  if (hasBand && band) {
    const grouped = new Map<
      ElectronicBandChannelKey,
      { label: string; color: string; dashed: boolean; arrays: Array<readonly (number | null)[]> }
    >();

    for (const s of band.series) {
      const channel = resolveBandChannelKey(s, band);
      if (hiddenChannels?.has(channel)) continue;
      let bucket = grouped.get(channel);
      if (!bucket) {
        const meta = getChannelStyle(channel, theme, messages);
        bucket = {
          label: s.label ?? meta.label,
          color: s.color ?? meta.color,
          dashed: meta.dashed,
          arrays: [],
        };
        grouped.set(channel, bucket);
      }
      bucket.arrays.push(s.values);
    }

    for (const [channel, bucket] of grouped.entries()) {
      const batched = batchLineSeriesWithNullGaps(
        band.kDistances,
        bucket.arrays,
        band.breakIndices,
      );
      const useGl = shouldUseScatterGl(batched.x.length, webglThreshold);
      if (useGl) usesWebGL = true;

      traces.push({
        type: useGl ? 'scattergl' : 'scatter',
        mode: 'lines',
        name: bucket.label,
        legendgroup: channel,
        showlegend: false,
        x: batched.x,
        y: batched.y,
        line: {
          color: bucket.color,
          width: 1.35,
          dash: bucket.dashed ? 'dash' : 'solid',
        },
        hovertemplate: `%{y:.3f} eV<extra>${bucket.label}</extra>`,
        connectgaps: false,
        xaxis: 'x',
        yaxis: 'y',
      });
    }

    if (showBandEdgeMarkers && band.markers && band.markers.length > 0) {
      traces.push({
        type: 'scatter',
        mode: 'markers',
        name: messages.electronic.bandEdge,
        showlegend: false,
        x: band.markers.map((m) => m.x),
        y: band.markers.map((m) => m.y),
        text: band.markers.map(
          (m) =>
            m.label ??
            (m.kind === 'vbm'
              ? messages.electronic.vbm
              : m.kind === 'cbm'
                ? messages.electronic.cbm
                : messages.electronic.bandEdge),
        ),
        hovertemplate: '%{text}<br>%{y:.3f} eV<extra></extra>',
        marker: {
          color: theme.bandEdgeMarker,
          size: 10,
          line: { color: theme.bandEdgeStroke, width: 2 },
        },
        cliponaxis: false,
        xaxis: 'x',
        yaxis: 'y',
      });
    }
  }

  // 2. DOS traces — uses x/y when standalone (full width!) and x2/y2 when paired with Band.
  const dosXAxis = hasBoth ? 'x2' : 'x';
  const dosYAxis = hasBoth ? 'y2' : 'y';
  if (hasDos && dos) {
    dos.series.forEach((series, index) => {
      const isTotal = series.isTotal ?? (series.id === 'total' || index === 0);
      const color =
        series.color ??
        (isTotal ? theme.dosTotal : theme.seriesPalette[index % theme.seriesPalette.length]);
      const name = series.label ?? (isTotal ? messages.electronic.totalDos : series.id);
      const len = Math.min(dos.energies.length, series.values.length);
      const energies = len === dos.energies.length ? dos.energies : dos.energies.slice(0, len);
      const values = len === series.values.length ? series.values : series.values.slice(0, len);

      traces.push({
        type: 'scatter',
        mode: 'lines',
        name,
        x: values,
        y: energies,
        line: {
          color,
          width: isTotal ? 1.8 : 1.25,
          dash: series.spin === 'down' ? 'dash' : 'solid',
        },
        fill: isTotal ? 'tozerox' : undefined,
        fillcolor: isTotal ? (series.fillColor ?? theme.dosTotalFill) : undefined,
        hovertemplate: '(%{x:.3f}, %{y:.3f} eV)<extra>%{fullData.name}</extra>',
        connectgaps: false,
        xaxis: dosXAxis,
        yaxis: dosYAxis,
      });
    });
  }

  // 3. Layout (cleanly supports Band-only, DOS-only, and Coupled Band+DOS)
  const bandDomainEnd = hasBoth ? 0.69 : 1;
  const dosDomainStart = hasBoth ? 0.725 : 0;
  const ticks = band?.highSymmetryTicks ?? [];
  const dosXRange = hasDos ? computeVisibleDosXRange(dos, activeYRange) : [0, 1];

  const shapes: Array<Record<string, unknown>> = [];
  if (hasBand) {
    for (const tick of ticks) {
      shapes.push({
        type: 'line',
        xref: 'x',
        yref: 'paper',
        x0: tick.position,
        x1: tick.position,
        y0: 0,
        y1: 1,
        line: { color: theme.axis, width: 1, dash: 'dot' },
        opacity: 0.35,
        layer: 'below',
      });
    }
  }
  if (showFermiLine) {
    shapes.push({
      type: 'line',
      xref: 'paper',
      yref: 'y',
      x0: 0,
      x1: hasBoth ? bandDomainEnd : 1,
      y0: 0,
      y1: 0,
      line: { color: theme.zeroLine, width: 1.5, dash: 'dash' },
      layer: 'below',
    });
    if (hasBoth) {
      shapes.push({
        type: 'line',
        xref: 'paper',
        yref: 'y2',
        x0: dosDomainStart,
        x1: 1,
        y0: 0,
        y1: 0,
        line: { color: theme.zeroLine, width: 1.5, dash: 'dash' },
        layer: 'below',
      });
    }
  }
  if (typeof hoverEnergy === 'number' && Number.isFinite(hoverEnergy)) {
    shapes.push({
      type: 'line',
      xref: 'paper',
      yref: 'y',
      x0: 0,
      x1: 1,
      y0: hoverEnergy,
      y1: hoverEnergy,
      line: { color: theme.accent, width: 1.2, dash: 'dot' },
      layer: 'above',
    });
  }

  const baseAxis = {
    showline: true,
    mirror: true,
    linecolor: theme.axis,
    linewidth: 1,
    ticks: 'inside',
    tickcolor: theme.axis,
    tickfont: { color: theme.inkMuted, size: 12 },
    zeroline: false,
  };

  const kRange =
    hasBand && band && band.kDistances.length > 0
      ? [band.kDistances[0], band.kDistances[band.kDistances.length - 1]]
      : undefined;

  const layout: PlotlyLayout = {
    ...themeToPlotlyBaseLayout(theme),
    margin: {
      t: 14,
      r: hasDos ? 132 : 16,
      b: 46,
      l: showYAxisLabels ? 58 : 10,
    },
    hovermode: 'closest',
    dragmode: 'zoom',
    showlegend: hasDos,
    legend: hasDos
      ? {
          orientation: 'v',
          x: 1.02,
          xanchor: 'left',
          y: 1,
          yanchor: 'top',
          bgcolor: theme.tooltipBackground,
          bordercolor: theme.tooltipBorder,
          borderwidth: 1,
          font: { size: 12, color: theme.inkMuted },
        }
      : undefined,
    xaxis: hasBand
      ? {
          ...baseAxis,
          domain: [0, bandDomainEnd],
          range: kRange,
          showgrid: false,
          title: { text: messages.electronic.waveVector, font: { size: 13, color: theme.ink } },
          tickmode: ticks.length > 0 ? 'array' : 'auto',
          tickvals: ticks.map((t) => t.position),
          ticktext: ticks.map((t) => t.label),
        }
      : {
          ...baseAxis,
          domain: [0, 1],
          range: [dosXRange[0], dosXRange[1]],
          showgrid: true,
          gridcolor: theme.grid,
          title: { text: messages.electronic.densityAxis, font: { size: 13, color: theme.ink } },
        },
    yaxis: {
      ...baseAxis,
      domain: [0, 1],
      range: [activeYRange[0], activeYRange[1]],
      showgrid: true,
      gridcolor: theme.grid,
      showticklabels: showYAxisLabels,
      title: showYAxisLabels
        ? { text: messages.electronic.energyAxis, font: { size: 13, color: theme.ink } }
        : undefined,
    },
    ...(hasBoth
      ? {
          xaxis2: {
            ...baseAxis,
            domain: [dosDomainStart, 1],
            range: [dosXRange[0], dosXRange[1]],
            showgrid: true,
            gridcolor: theme.grid,
            title: { text: messages.electronic.densityAxis, font: { size: 13, color: theme.ink } },
          },
          yaxis2: {
            ...baseAxis,
            anchor: 'x2',
            domain: [0, 1],
            matches: 'y',
            range: [activeYRange[0], activeYRange[1]],
            showticklabels: false,
            showgrid: true,
            gridcolor: theme.grid,
          },
        }
      : {}),
    shapes,
  };

  return {
    traces,
    layout,
    modules: usesWebGL ? ['scatter', 'scattergl'] : ['scatter'],
    defaultYRange,
  };
}

export function extractRelayoutYRange(
  event: Readonly<Record<string, unknown>>,
): NumericRange | 'reset' | null {
  if (event['yaxis.autorange'] === true || event['yaxis2.autorange'] === true) {
    return 'reset';
  }
  for (const axis of ['yaxis', 'yaxis2'] as const) {
    const nested = event[axis];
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
    const r0 = event[`${axis}.range[0]`];
    const r1 = event[`${axis}.range[1]`];
    if (r0 !== undefined && r1 !== undefined) {
      const min = Number(r0);
      const max = Number(r1);
      if (Number.isFinite(min) && Number.isFinite(max) && min < max) {
        return [min, max];
      }
    }
  }
  return null;
}

export function extractHoverYValue(event: Readonly<Record<string, unknown>>): number | null {
  const points = event.points;
  if (!Array.isArray(points) || points.length === 0) return null;
  const first = points[0] as { y?: unknown } | undefined;
  const value = typeof first?.y === 'number' ? first.y : Number(first?.y);
  return Number.isFinite(value) ? value : null;
}

function getChannelStyle(
  channel: ElectronicBandChannelKey,
  theme: MatsciVizThemeTokens,
  messages: MatsciVizMessages,
): { label: string; color: string; dashed: boolean } {
  switch (channel) {
    case 'spin-up':
      return { label: messages.electronic.spinUp, color: theme.spinUp, dashed: false };
    case 'spin-down':
      return { label: messages.electronic.spinDown, color: theme.spinDown, dashed: true };
    case 'band-a':
      return { label: messages.electronic.bandA, color: theme.socBandA, dashed: false };
    case 'band-b':
      return { label: messages.electronic.bandB, color: theme.socBandB, dashed: false };
    case 'band':
      return { label: messages.electronic.band, color: theme.bandPrimary, dashed: false };
  }
}
