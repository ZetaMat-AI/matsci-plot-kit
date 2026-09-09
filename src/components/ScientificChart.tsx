import { useMemo } from "react";
import { ChartCard, ChartLegend } from "./ChartCard";
import { ChartEmptyState } from "./ChartEmptyState";
import { PlotlyScientificPlot } from "./PlotlyScientificPlot";
import { getScientificYRange } from "../data/scientific";
import type { BandStructureChartData, ChartLabels, ChartTheme, DensityOfStatesChartData } from "../data/types";

export interface ScientificChartProps {
  band: BandStructureChartData;
  dos?: DensityOfStatesChartData | null;
  title?: string;
  labels?: ChartLabels;
  theme?: ChartTheme;
  height?: number;
  emptyLabel?: string;
  className?: string;
}

export function ScientificChart({ band, dos, title, labels, theme, height = 360, emptyLabel, className = "" }: ScientificChartProps) {
  const hasBand = band.x.length > 0 && band.series.length > 0;
  const hasDos = Boolean(dos?.energy.length && dos.series.length);
  const yDomain = useMemo(() => getScientificYRange(band, dos ?? undefined), [band, dos]);
  if (!hasBand && !hasDos) return <ChartCard title={title} className={className}><ChartEmptyState label={emptyLabel} /></ChartCard>;
  return (
    <ChartCard title={title} className={className} legend={hasDos && dos ? <ChartLegend items={dos.series.map((series) => ({ label: series.label ?? series.id, color: series.color ?? "#4b5563" }))} /> : undefined}>
      <PlotlyScientificPlot band={hasBand ? band : null} dos={hasDos ? dos : null} labels={labels} theme={theme} height={height} yDomain={yDomain} />
    </ChartCard>
  );
}
