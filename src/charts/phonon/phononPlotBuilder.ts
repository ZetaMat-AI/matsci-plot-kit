import {
  batchLineSeriesWithNullGaps,
  computeFiniteBounds,
  shouldUseScatterGl,
  type PlotlyLayout,
  type PlotlyTrace,
  type PlotlyTraceModule,
} from '../../core/plotly';
import { formatMessage } from '../../i18n/registry';
import type { MatsciVizMessages } from '../../i18n/types';
import {
  THZ_TO_CM1,
  type PhononDispersionData,
  type PhononDosData,
  type PhononFrequencyUnit,
} from '../../schemas/phonon';
import type { NumericRange } from '../../sync/EnergyRangeSyncProvider';
import { themeToPlotlyBaseLayout } from '../../theme/resolveTheme';
import type { MatsciVizThemeTokens } from '../../theme/types';

export function getPhononUnitScale(from: PhononFrequencyUnit, to: PhononFrequencyUnit): number {
  if (from === to) return 1;
  return from === 'THz' ? THZ_TO_CM1 : 1 / THZ_TO_CM1;
}

export function getPhononUnitDisplayLabel(
  unit: PhononFrequencyUnit,
  messages: MatsciVizMessages,
): string {
  return unit === 'THz' ? messages.phonon.unitThz : messages.phonon.unitCm1;
}

export function computeDefaultPhononFrequencyRange(
  dispersion: PhononDispersionData | null | undefined,
  dos: PhononDosData | null | undefined,
  displayUnit: PhononFrequencyUnit,
): NumericRange {
  // Prefer dispersion bounds when available so zero-intensity high-frequency DOS tails do not compress branches.
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;

  if (dispersion && dispersion.branches.length > 0) {
    const scale = getPhononUnitScale(dispersion.unit, displayUnit);
    for (const branch of dispersion.branches) {
      const bounds = computeFiniteBounds(branch.values);
      if (bounds) {
        const sMin = bounds[0] * scale;
        const sMax = bounds[1] * scale;
        if (sMin < min) min = sMin;
        if (sMax > max) max = sMax;
      }
    }
  } else if (dos && dos.frequencies.length > 0) {
    const scale = getPhononUnitScale(dos.unit, displayUnit);
    const bounds = computeFiniteBounds(dos.frequencies);
    if (bounds) {
      min = bounds[0] * scale;
      max = bounds[1] * scale;
    }
  }

  if (min > max) {
    return displayUnit === 'THz' ? [0, 15] : [0, 500];
  }
  const span = Math.max(max - min, displayUnit === 'THz' ? 1 : 30);
  const pad = span * 0.05;
  const lower = min >= -1e-6 ? 0 : Number((min - pad).toFixed(2));
  const upper = Number((max + pad).toFixed(2));
  return [lower, upper];
}

export function computeVisiblePhononDosXRange(
  dos: PhononDosData | null | undefined,
  displayUnit: PhononFrequencyUnit,
  yRange?: NumericRange | null,
): NumericRange {
  if (!dos || dos.frequencies.length === 0 || dos.series.length === 0) {
    return [0, 1];
  }
  const scale = getPhononUnitScale(dos.unit, displayUnit);
  const yMin = yRange ? Math.min(yRange[0], yRange[1]) : Number.NEGATIVE_INFINITY;
  const yMax = yRange ? Math.max(yRange[0], yRange[1]) : Number.POSITIVE_INFINITY;
  const values: number[] = [];

  for (const series of dos.series) {
    const len = Math.min(dos.frequencies.length, series.values.length);
    for (let i = 0; i < len; i += 1) {
      const freq = dos.frequencies[i] * scale;
      const val = series.values[i];
      if (freq < yMin || freq > yMax) continue;
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        values.push(val);
      }
    }
  }
  if (values.length === 0) return [0, 1];
  values.sort((a, b) => a - b);
  const p98 = values[Math.min(values.length - 1, Math.floor(values.length * 0.98))];
  const peak = Math.max(p98, values[values.length - 1] * 0.65, 0.1);
  return [0, Number((peak * 1.08).toFixed(4))];
}

export interface BuildPhononPlotOptions {
  dispersion?: PhononDispersionData | null;
  dos?: PhononDosData | null;
  unit: PhononFrequencyUnit;
  theme: MatsciVizThemeTokens;
  messages: MatsciVizMessages;
  yRange?: NumericRange | null;
  hoverFrequency?: number | null;
  /** Render Y-axis tick labels and axis title. Set false on a side-by-side linked Phonon DOS panel. */
  showYAxisLabels?: boolean;
  webglThreshold?: number;
}

export interface BuiltPhononPlot {
  traces: PlotlyTrace[];
  layout: PlotlyLayout;
  modules: PlotlyTraceModule[];
  defaultYRange: NumericRange;
}

export function buildPhononPlot({
  dispersion,
  dos,
  unit,
  theme,
  messages,
  yRange,
  hoverFrequency,
  showYAxisLabels = true,
  webglThreshold,
}: BuildPhononPlotOptions): BuiltPhononPlot {
  const hasDispersion = Boolean(
    dispersion && dispersion.qDistances.length > 0 && dispersion.branches.length > 0,
  );
  const hasDos = Boolean(dos && dos.frequencies.length > 0 && dos.series.length > 0);
  const hasBoth = hasDispersion && hasDos;
  const defaultYRange = computeDefaultPhononFrequencyRange(dispersion, dos, unit);
  const activeYRange = yRange ?? defaultYRange;
  const unitLabel = getPhononUnitDisplayLabel(unit, messages);

  const traces: PlotlyTrace[] = [];
  let usesWebGL = false;

  if (hasDispersion && dispersion) {
    const scale = getPhononUnitScale(dispersion.unit, unit);
    const scaledArrays = dispersion.branches.map((branch) =>
      scale === 1 ? branch.values : branch.values.map((val) => (val === null ? null : val * scale)),
    );
    const batched = batchLineSeriesWithNullGaps(
      dispersion.qDistances,
      scaledArrays,
      dispersion.breakIndices,
    );
    const useGl = shouldUseScatterGl(batched.x.length, webglThreshold);
    if (useGl) usesWebGL = true;

    traces.push({
      type: useGl ? 'scattergl' : 'scatter',
      mode: 'lines',
      name: messages.phonon.dispersionTitle,
      showlegend: false,
      x: batched.x,
      y: batched.y,
      line: {
        color: theme.spinUp,
        width: 1.4,
      },
      hovertemplate: `%{y:.2f} ${unitLabel}<extra></extra>`,
      connectgaps: false,
      xaxis: 'x',
      yaxis: 'y',
    });
  }

  const dosXAxis = hasBoth ? 'x2' : 'x';
  const dosYAxis = hasBoth ? 'y2' : 'y';
  if (hasDos && dos) {
    const scale = getPhononUnitScale(dos.unit, unit);
    const scaledFreqs = scale === 1 ? dos.frequencies : dos.frequencies.map((freq) => freq * scale);

    dos.series.forEach((series, index) => {
      const isTotal = series.isTotal ?? (series.id === 'total' || index === 0);
      const color =
        series.color ??
        (isTotal ? theme.dosTotal : theme.seriesPalette[index % theme.seriesPalette.length]);
      const name = series.label ?? (isTotal ? messages.phonon.totalDos : series.id);
      const len = Math.min(scaledFreqs.length, series.values.length);
      const freqs = len === scaledFreqs.length ? scaledFreqs : scaledFreqs.slice(0, len);
      const values = len === series.values.length ? series.values : series.values.slice(0, len);

      traces.push({
        type: 'scatter',
        mode: 'lines',
        name,
        x: values,
        y: freqs,
        line: {
          color,
          width: isTotal ? 1.8 : 1.25,
        },
        fill: isTotal ? 'tozerox' : undefined,
        fillcolor: isTotal ? (series.fillColor ?? theme.dosTotalFill) : undefined,
        hovertemplate: `(%{x:.3f}, %{y:.2f} ${unitLabel})<extra>%{fullData.name}</extra>`,
        connectgaps: false,
        xaxis: dosXAxis,
        yaxis: dosYAxis,
      });
    });
  }

  const dispDomainEnd = hasBoth ? 0.72 : 1;
  const dosDomainStart = hasBoth ? 0.755 : 0;
  const ticks = dispersion?.highSymmetryTicks ?? [];
  const dosXRange = hasDos ? computeVisiblePhononDosXRange(dos, unit, activeYRange) : [0, 1];
  const hasImaginary = activeYRange[0] < -1e-6;

  const shapes: Array<Record<string, unknown>> = [];
  if (hasDispersion) {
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
  if (hasImaginary) {
    shapes.push({
      type: 'line',
      xref: 'paper',
      yref: 'y',
      x0: 0,
      x1: hasBoth ? dispDomainEnd : 1,
      y0: 0,
      y1: 0,
      line: { color: theme.danger, width: 1.25, dash: 'dash' },
      opacity: 0.7,
      layer: 'below',
    });
  }
  if (typeof hoverFrequency === 'number' && Number.isFinite(hoverFrequency)) {
    shapes.push({
      type: 'line',
      xref: 'paper',
      yref: 'y',
      x0: 0,
      x1: 1,
      y0: hoverFrequency,
      y1: hoverFrequency,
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

  const qRange =
    hasDispersion && dispersion && dispersion.qDistances.length > 0
      ? [dispersion.qDistances[0], dispersion.qDistances[dispersion.qDistances.length - 1]]
      : undefined;

  const freqAxisTitle = formatMessage(messages.phonon.frequencyAxis, { unit: unitLabel });

  const layout: PlotlyLayout = {
    ...themeToPlotlyBaseLayout(theme),
    margin: {
      t: 14,
      r: hasDos ? 132 : 16,
      b: 46,
      l: showYAxisLabels ? 64 : 10,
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
    xaxis: hasDispersion
      ? {
          ...baseAxis,
          domain: [0, dispDomainEnd],
          range: qRange,
          showgrid: false,
          title: { text: messages.phonon.waveVector, font: { size: 13, color: theme.ink } },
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
          title: { text: messages.phonon.densityAxis, font: { size: 13, color: theme.ink } },
        },
    yaxis: {
      ...baseAxis,
      domain: [0, 1],
      range: [activeYRange[0], activeYRange[1]],
      showgrid: true,
      gridcolor: theme.grid,
      showticklabels: showYAxisLabels,
      title: showYAxisLabels
        ? { text: freqAxisTitle, font: { size: 13, color: theme.ink } }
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
            title: { text: messages.phonon.densityAxis, font: { size: 13, color: theme.ink } },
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
