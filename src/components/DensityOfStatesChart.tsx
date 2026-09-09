import { ChartCard, ChartLegend } from "./ChartCard";
import { ChartEmptyState } from "./ChartEmptyState";
import { PlotlyScientificPlot } from "./PlotlyScientificPlot";
import type { ChartLabels, ChartTheme, DensityOfStatesChartData, PlotRange } from "../data/types";

export interface DensityOfStatesChartProps {
  data: DensityOfStatesChartData;
  title?: string;
  labels?: ChartLabels;
  theme?: ChartTheme;
  height?: number;
  yDomain?: PlotRange;
  emptyLabel?: string;
  className?: string;
  bare?: boolean;
}

export function DensityOfStatesChart({ data, title = "Density of states (DOS)", labels, theme, height = 340, yDomain, emptyLabel, className = "", bare = false }: DensityOfStatesChartProps) {
  const content = data.energy.length && data.series.length ? (
    <PlotlyScientificPlot dos={data} labels={{ densityOfStates: "Density", y: "Energy (eV)", ...labels }} theme={theme} height={height} yDomain={yDomain} />
  ) : <ChartEmptyState label={emptyLabel} />;
  if (bare) return <div className={`mvk-chart-region ${className}`.trim()}>{content}</div>;
  return <ChartCard title={title} legend={<ChartLegend items={data.series.map((series) => ({ label: series.label ?? series.id, color: series.color ?? "#4b5563" }))} />} className={className}>{content}</ChartCard>;
}
