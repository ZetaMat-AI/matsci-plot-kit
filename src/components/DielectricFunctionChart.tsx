import { ChartLegend } from "./ChartCard";
import { OpticalSpectrumChart, type OpticalSpectrumChartProps } from "./OpticalSpectrumChart";
import type { OpticalSeries } from "../data/types";

export interface DielectricFunctionChartProps extends Omit<OpticalSpectrumChartProps, "series" | "title" | "labels"> {
  real: OpticalSeries | null;
  imaginary: OpticalSeries | null;
  title?: string;
  labels?: OpticalSpectrumChartProps["labels"];
}

export function DielectricFunctionChart({ real, imaginary, title = "Dielectric function", labels, ...props }: DielectricFunctionChartProps) {
  const series: OpticalSeries[] = [];
  if (real) {
    series.push({ ...real, label: real.label ?? "Real ε₁", color: real.color ?? "#2f73d2" });
  }
  if (imaginary) {
    series.push({
      ...imaginary,
      label: imaginary.label ?? "Imaginary ε₂",
      color: imaginary.color ?? "#d46868",
      dash: imaginary.dash ?? "5 4",
    });
  }
  return (
    <OpticalSpectrumChart
      {...props}
      series={series}
      title={title}
      labels={{ x: "Energy (eV)", y: "Dielectric constant", ...labels }}
      unit={undefined}
    />
  );
}

export function DielectricLegend({ realLabel = "Real ε₁", imaginaryLabel = "Imaginary ε₂" }: { realLabel?: string; imaginaryLabel?: string }) {
  return <ChartLegend items={[{ label: realLabel, color: "#2f73d2" }, { label: imaginaryLabel, color: "#d46868", dash: "5 4" }]} />;
}
