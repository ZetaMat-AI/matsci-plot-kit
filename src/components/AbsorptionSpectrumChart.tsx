import { OpticalSpectrumChart, type OpticalSpectrumChartProps } from "./OpticalSpectrumChart";

export type AbsorptionSpectrumChartProps = Omit<OpticalSpectrumChartProps, "title" | "labels"> & {
  title?: string;
  labels?: OpticalSpectrumChartProps["labels"];
};

export function AbsorptionSpectrumChart({ title = "Absorption spectrum", labels, ...props }: AbsorptionSpectrumChartProps) {
  return (
    <OpticalSpectrumChart
      {...props}
      title={title}
      labels={{ x: "Energy (eV)", y: "Absorption coefficient (cm⁻¹)", ...labels }}
    />
  );
}
