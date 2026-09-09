import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Plotly from "plotly.js/lib/core";
import scatter from "plotly.js/lib/scatter";
import createPlotlyComponent from "react-plotly.js/factory";
import type { Config, Data, Layout, PlotRelayoutEvent } from "plotly.js";
import { getDosMax } from "../data/utils";
import { getScientificYRange } from "../data/scientific";
import type {
  BandStructureChartData,
  ChartLabels,
  ChartTheme,
  DensityOfStatesChartData,
  PlotRange,
} from "../data/types";

const DOS_COLORS: Record<string, string> = {
  total: "#4b5563",
  Mo: "#e2232a",
  S: "#229b2b",
  Br: "#a75878",
  Cr: "#287a78",
  s: "#d86a5b",
  p: "#4d8ed0",
  d: "#5aa477",
};
const DOS_FALLBACK_COLORS = ["#99633d", "#6d5ca5", "#2979b8", "#a75878", "#287a78"];
const DEFAULT_BAND_COLOR = "#1f77b4";

Plotly.register([scatter]);
const Plot = createPlotlyComponent(Plotly);

export interface PlotlyScientificPlotProps {
  band?: BandStructureChartData | null;
  dos?: DensityOfStatesChartData | null;
  labels?: ChartLabels;
  theme?: ChartTheme;
  height?: number;
  yDomain?: PlotRange;
  showMarkers?: boolean;
  className?: string;
  phonon?: boolean;
}

export function PlotlyScientificPlot({
  band,
  dos,
  labels,
  theme,
  height = 360,
  yDomain,
  showMarkers = true,
  className = "",
  phonon = false,
}: PlotlyScientificPlotProps) {
  const hasBand = Boolean(band?.x.length && band.series.length);
  const hasDos = Boolean(dos?.energy.length && dos.series.length) && !phonon;
  const defaultYRange = useMemo(
    () => getScientificYRange(band ?? emptyBandData(), hasDos ? dos ?? undefined : undefined),
    [band, dos, hasDos],
  );
  const [linkedYRange, setLinkedYRange] = useState<PlotRange | null>(null);
  const [plotRevision, setPlotRevision] = useState(0);
  const linkedYRangeRef = useRef<PlotRange | null>(null);

  const commitLinkedYRange = useCallback((range: PlotRange | null) => {
    if (areOptionalRangesEqual(linkedYRangeRef.current, range)) return;
    linkedYRangeRef.current = range;
    setLinkedYRange(range);
    setPlotRevision((revision) => revision + 1);
  }, []);

  useEffect(() => {
    commitLinkedYRange(null);
  }, [commitLinkedYRange, defaultYRange, yDomain]);

  const traces = useMemo(
    () => buildPlotlyTraces(band, dos, labels, phonon, showMarkers, hasBand),
    [band, dos, labels, phonon, showMarkers, hasBand],
  );
  const layout = useMemo(
    () =>
      buildPlotlyLayout(
        band,
        dos,
        labels,
        phonon,
        yDomain ?? linkedYRange ?? defaultYRange,
        theme,
        hasDos,
        hasBand,
      ),
    [band, dos, labels, phonon, yDomain, linkedYRange, defaultYRange, theme, hasDos, hasBand],
  );

  const handleRelayout = useCallback(
    (event: Readonly<PlotRelayoutEvent>) => {
      if (phonon || !hasDos) return;
      const payload = event as Readonly<Record<string, unknown>>;
      if (payload["yaxis.autorange"] === true || payload["yaxis2.autorange"] === true) {
        commitLinkedYRange(null);
        return;
      }
      const range = getChangedRelayoutYRange(payload, linkedYRangeRef.current);
      if (range) commitLinkedYRange(range);
    },
    [commitLinkedYRange, hasDos, phonon],
  );

  const config: Partial<Config> = {
    responsive: true,
    displayModeBar: false,
    doubleClick: "reset",
    scrollZoom: false,
    showTips: false,
  };

  if (!hasBand && !hasDos) return null;

  return (
    <div className={`mvk-plotly-scientific ${className}`.trim()} style={{ height }}>
      <Plot
        data={traces}
        layout={layout}
        config={config}
        revision={plotRevision}
        onRelayout={handleRelayout}
        onDoubleClick={() => commitLinkedYRange(null)}
        useResizeHandler
        style={{ width: "100%", height: "100%" }}
        className="mvk-plotly-scientific__plot"
      />
    </div>
  );
}

function buildPlotlyTraces(
  band: BandStructureChartData | null | undefined,
  dos: DensityOfStatesChartData | null | undefined,
  labels: ChartLabels | undefined,
  phonon: boolean,
  showMarkers: boolean,
  hasBand: boolean,
): Data[] {
  const traces: Data[] = [];
  if (band?.x.length && band.series.length) {
    for (const series of band.series) {
      traces.push({
        type: "scatter",
        mode: "lines",
        x: band.x,
        y: series.values,
        name: series.label ?? series.id,
        showlegend: false,
        hovertemplate: phonon
          ? "%{y:.2f} cm⁻¹<extra></extra>"
          : `%{y:.2f} eV<extra>${series.label ?? labels?.y ?? "Band"}</extra>`,
        line: { color: series.color ?? DEFAULT_BAND_COLOR, width: 1.15 },
        xaxis: "x",
        yaxis: "y",
        connectgaps: false,
      });
    }
    if (showMarkers && band.markers?.length) {
      traces.push({
        type: "scatter",
        mode: "markers",
        x: band.markers.map((marker) => marker.x),
        y: band.markers.map((marker) => marker.y),
        text: band.markers.map((marker) => marker.label ?? "Band edge"),
        name: "Band edge",
        showlegend: false,
        hovertemplate: "%{text}<br>%{y:.2f} eV<extra></extra>",
        marker: { color: "#7e259b", size: 12, line: { color: "#ffffff", width: 2.5 } },
        cliponaxis: false,
        xaxis: "x",
        yaxis: "y",
      });
    }
  }

  if (!phonon && dos?.energy.length && dos.series.length) {
    for (const [index, series] of dos.series.entries()) {
      const values = series.values.slice(0, dos.energy.length);
      if (!values.some((value) => Number.isFinite(value))) continue;
      const isTotal = series.id === "total" || index === 0;
      traces.push({
        type: "scatter",
        mode: "lines",
        x: values,
        y: dos.energy.slice(0, values.length),
        name: series.label ?? series.id,
        hovertemplate: "(%{x:.4f}, %{y:.4f})<extra>%{fullData.name}</extra>",
        line: {
          color: series.color ?? getDosSeriesColor(series.id, index),
          width: isTotal ? 1.7 : 1.15,
        },
        fill: isTotal ? "tozerox" : undefined,
        fillcolor: isTotal ? (series.fill ?? "rgba(68, 68, 68, 0.18)") : undefined,
        xaxis: hasBand ? "x2" : "x",
        yaxis: hasBand ? "y2" : "y",
        connectgaps: false,
      });
    }
  }
  return traces;
}

function buildPlotlyLayout(
  band: BandStructureChartData | null | undefined,
  dos: DensityOfStatesChartData | null | undefined,
  labels: ChartLabels | undefined,
  phonon: boolean,
  yRange: PlotRange,
  theme: ChartTheme | undefined,
  hasDos: boolean,
  hasBand: boolean,
): Partial<Layout> {
  const hasDataBand = Boolean(band?.x.length && band.series.length) && hasBand;
  const hasDualAxes = hasDataBand && hasDos;
  const isDosOnly = !hasDataBand && hasDos;
  const bandDomainEnd = hasDualAxes ? 0.694 : 1;
  const dosDomainStart = hasDualAxes ? 0.728 : 0;
  const xTicks = band?.ticks ?? [];
  const shapes: NonNullable<Layout["shapes"]> = xTicks.map((tick) => ({
    type: "line",
    xref: "x",
    yref: "paper",
    x0: tick.value,
    x1: tick.value,
    y0: 0,
    y1: 1,
    line: { color: theme?.grid ?? "#d6dde5", width: 1, dash: "dot" },
    layer: "below",
  }));
  if (!phonon && hasDataBand) {
    shapes.push({
      type: "line",
      xref: "paper",
      yref: "y",
      x0: 0,
      x1: bandDomainEnd,
      y0: 0,
      y1: 0,
      line: { color: "#ffffff", width: 1.5 },
      layer: "below",
    });
  }
  if (!phonon && hasDos && dos && hasDualAxes) {
    shapes.push({
      type: "line",
      xref: "x2",
      yref: "y2",
      x0: 0,
      x1: getDosMax(dos.series.flatMap((series) => series.values)),
      y0: 0,
      y1: 0,
      line: { color: "#ffffff", width: 1.5 },
      layer: "below",
    });
  }

  const baseAxis = {
    showgrid: false,
    zeroline: false,
    showline: true,
    mirror: true,
    linecolor: theme?.axis ?? "#4a4a4a",
    linewidth: 1,
    ticks: "inside" as const,
    tickcolor: theme?.axis ?? "#4a4a4a",
    tickfont: { color: theme?.axisText ?? "#46515d", size: 13 },
  };
  return {
    autosize: true,
    paper_bgcolor: "transparent",
    plot_bgcolor: theme?.plotBackground ?? "#e4e7ea",
    margin: { t: hasDualAxes ? 8 : 12, r: hasDualAxes ? 150 : 20, b: 44, l: 58 },
    font: { color: theme?.axisText ?? "#46515d", size: 13 },
    hoverlabel: { font: { size: 13 } },
    hovermode: "closest",
    dragmode: "zoom",
    showlegend: hasDos,
    legend: hasDos
      ? { orientation: "v", x: 1.03, xanchor: "left", y: 1, yanchor: "top", font: { size: 13, color: theme?.axisText ?? "#46515d" }, bgcolor: "rgba(255,255,255,0.88)" }
      : undefined,
    xaxis: isDosOnly
      ? { ...baseAxis, domain: [0, 1], title: { text: labels?.densityOfStates ?? "Density", font: { size: 13 } }, range: [0, dos ? getDosMax(dos.series.flatMap((series) => series.values)) : 1], showgrid: true, gridcolor: "rgba(255,255,255,0.96)" }
      : { ...baseAxis, domain: [0, bandDomainEnd], title: { text: labels?.x ?? "Wave vector", font: { size: 13 } }, tickmode: xTicks.length ? "array" : "auto", tickvals: xTicks.map((tick) => tick.value), ticktext: xTicks.map((tick) => tick.label) },
    yaxis: { ...baseAxis, domain: [0, 1], range: phonon ? undefined : yRange, title: { text: phonon ? labels?.frequency ?? "Frequency (cm⁻¹)" : labels?.y ?? labels?.energy ?? "Energy (eV)", font: { size: 13 } }, showgrid: true, gridcolor: "rgba(255,255,255,0.96)", zeroline: !phonon, zerolinecolor: "#ffffff", zerolinewidth: 1.5 },
    ...(hasDualAxes && dos
      ? {
          xaxis2: { ...baseAxis, domain: [dosDomainStart, 1], title: { text: labels?.densityOfStates ?? "Density", font: { size: 13 } }, range: [0, getDosMax(dos.series.flatMap((series) => series.values))], showgrid: true, gridcolor: "rgba(255,255,255,0.96)" },
          yaxis2: { ...baseAxis, anchor: "x2" as const, domain: [0, 1], matches: "y", range: phonon ? undefined : yRange, showticklabels: false, showgrid: true, gridcolor: "rgba(255,255,255,0.96)", zeroline: false },
        }
      : {}),
    shapes,
  } as unknown as Partial<Layout>;
}

function getDosSeriesColor(key: string, index: number) {
  return DOS_COLORS[key] ?? DOS_FALLBACK_COLORS[index % DOS_FALLBACK_COLORS.length];
}

function getRelayoutAxisRange(payload: Readonly<Record<string, unknown>>, axis: "yaxis" | "yaxis2"): PlotRange | null {
  const axisUpdate = payload[axis];
  if (isRecord(axisUpdate) && Array.isArray(axisUpdate.range)) {
    const range = axisUpdate.range.slice(0, 2).map((value) => toNumber(value));
    if (range.length === 2 && range.every((value): value is number => value !== null)) return [range[0], range[1]];
  }
  const min = toNumber(payload[`${axis}.range[0]`]);
  const max = toNumber(payload[`${axis}.range[1]`]);
  return min !== null && max !== null ? [min, max] : null;
}

function getChangedRelayoutYRange(payload: Readonly<Record<string, unknown>>, currentRange: PlotRange | null): PlotRange | null {
  return [getRelayoutAxisRange(payload, "yaxis"), getRelayoutAxisRange(payload, "yaxis2")]
    .filter((range): range is PlotRange => range !== null)
    .find((range) => !areRangesEqual(currentRange, range)) ?? null;
}

function toNumber(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(number) ? number : null;
}

function areRangesEqual(first: PlotRange | null, second: PlotRange) {
  return first?.[0] === second[0] && first[1] === second[1];
}

function areOptionalRangesEqual(first: PlotRange | null, second: PlotRange | null) {
  if (first === null || second === null) return first === second;
  return areRangesEqual(first, second);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function emptyBandData(): BandStructureChartData {
  return { x: [], series: [] };
}
