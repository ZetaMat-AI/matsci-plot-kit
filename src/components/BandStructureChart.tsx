import { ChartCard } from "./ChartCard";
import { ChartEmptyState } from "./ChartEmptyState";
import { PlotlyScientificPlot } from "./PlotlyScientificPlot";
import type { BandStructureChartData, ChartLabels, ChartTheme, PlotRange } from "../data/types";

export interface BandStructureChartProps {
  data: BandStructureChartData;
  title?: string;
  labels?: ChartLabels;
  theme?: ChartTheme;
  height?: number;
  yDomain?: PlotRange;
  showMarkers?: boolean;
  emptyLabel?: string;
  className?: string;
  bare?: boolean;
}

export function BandStructureChart({ data, title = "Band structure", labels, theme, height = 340, yDomain, showMarkers = true, emptyLabel, className = "", bare = false }: BandStructureChartProps) {
  const content = data.x.length && data.series.length ? (
    <PlotlyScientificPlot band={data} labels={{ x: "Wave vector", y: "Energy (eV)", ...labels }} theme={theme} height={height} yDomain={yDomain} showMarkers={showMarkers} />
  ) : <ChartEmptyState label={emptyLabel} />;
  if (bare) return <div className={`mvk-chart-region ${className}`.trim()}>{content}</div>;
  return <ChartCard title={title} className={className}>{content}</ChartCard>;
}

export function BandStructureLegend() {
  return null;
}
