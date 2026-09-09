import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard } from "./ChartCard";
import { ChartEmptyState } from "./ChartEmptyState";
import { formatChartNumber, getNumericRange } from "../data/utils";
import type { ChartLabels, ChartTheme, OpticalSeries } from "../data/types";

export interface OpticalSpectrumChartProps {
  series: OpticalSeries[];
  title?: string;
  labels?: ChartLabels;
  theme?: ChartTheme;
  height?: number;
  emptyLabel?: string;
  className?: string;
  unit?: string;
}

export function OpticalSpectrumChart({
  series,
  title = "Optical spectrum",
  labels,
  theme,
  height = 350,
  emptyLabel,
  className = "",
  unit,
}: OpticalSpectrumChartProps) {
  const chartData = useMemo(() => mergeSeries(series), [series]);
  const yDomain = getNumericRange(series.flatMap((item) => item.points.map((point) => point.y)), [0, 1]);
  const content = series.length && chartData.length ? (
    <div className="mvk-chart-plot" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 10, right: 18, left: 62, bottom: 38 }}>
          <CartesianGrid stroke={theme?.grid ?? "#e3eaf1"} strokeDasharray="3 4" />
          <XAxis
            dataKey="x"
            type="number"
            domain={["dataMin", "dataMax"]}
            tick={{ fill: theme?.axisText ?? "#65788d", fontSize: 12 }}
            axisLine={{ stroke: theme?.axis ?? "#a9b7c5" }}
            tickLine={false}
            label={{ value: labels?.x ?? "Energy (eV)", position: "bottom", offset: 12, fill: theme?.axisText ?? "#65788d", fontSize: 12 }}
          />
          <YAxis
            domain={yDomain}
            tick={{ fill: theme?.axisText ?? "#65788d", fontSize: 12 }}
            axisLine={{ stroke: theme?.axis ?? "#a9b7c5" }}
            tickLine={false}
            width={58}
            label={{ value: labels?.y ?? "Value", angle: -90, position: "left", offset: 18, fill: theme?.axisText ?? "#65788d", fontSize: 12 }}
          />
          <Tooltip
            contentStyle={{ border: "1px solid #d6e0ea", borderRadius: 6, fontSize: 12 }}
            formatter={(value, name) => [formatChartNumber(value), String(name)]}
            labelFormatter={(value) => `${labels?.x ?? "Energy"}: ${formatChartNumber(value)}`}
          />
          {series.map((item) => (
            <Line
              key={item.id}
              dataKey={item.id}
              name={item.label ?? item.id}
              type="monotone"
              stroke={item.color ?? "#2f73d2"}
              strokeDasharray={item.dash}
              strokeWidth={1.7}
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </LineChart>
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

function mergeSeries(series: OpticalSeries[]) {
  const points = series[0]?.points ?? [];
  return points.map((point, index) => {
    const row: Record<string, number> = { x: point.x };
    series.forEach((item) => {
      row[item.id] = item.points[index]?.y ?? Number.NaN;
    });
    return row;
  });
}
