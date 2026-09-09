import { useMemo } from "react";
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from "recharts";
import { ChartCard } from "./ChartCard";
import { ChartEmptyState } from "./ChartEmptyState";
import { formatChartNumber } from "../data/utils";
import type { ChartTheme, MechanicalPolarSeries } from "../data/types";

export interface MechanicalPolarChartProps {
  series: MechanicalPolarSeries | null | undefined;
  title?: string;
  unit?: string;
  color?: string;
  height?: number;
  theme?: ChartTheme;
  emptyLabel?: string;
  className?: string;
}

export function MechanicalPolarChart({
  series,
  title = "Directional property",
  unit,
  color = "#3979c9",
  height = 270,
  theme,
  emptyLabel,
  className = "",
}: MechanicalPolarChartProps) {
  const maxValue = Math.max(...(series?.points.map((point) => Math.abs(point.value)) ?? []), 1);
  const data = useMemo(
    () => series?.points.map((point) => ({ ...point, normalized: (Math.abs(point.value) / maxValue) * 100 })) ?? [],
    [maxValue, series],
  );
  const content = series?.points.length ? (
    <div className="mvk-chart-plot mvk-chart-plot--polar" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke={theme?.grid ?? "#d9e3ec"} />
          <PolarAngleAxis
            dataKey="angle"
            tick={{ fill: theme?.axisText ?? "#65788d", fontSize: 10 }}
            tickFormatter={(value: number) => (value % 60 === 0 ? `${value}°` : "")}
          />
          <PolarRadiusAxis tick={false} axisLine={false} />
          <Radar dataKey="normalized" stroke={color} fill={color} fillOpacity={0.16} strokeWidth={1.7} />
          <Tooltip
            contentStyle={{ border: "1px solid #d6e0ea", borderRadius: 6, fontSize: 12 }}
            formatter={(_, __, item) => [`${formatChartNumber(item?.payload?.value)}${unit ? ` ${unit}` : ""}`, series.label ?? title]}
            labelFormatter={(value) => `${value}°`}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  ) : (
    <ChartEmptyState label={emptyLabel} />
  );
  return (
    <ChartCard title={title} unit={unit} className={className}>
      {content}
    </ChartCard>
  );
}
