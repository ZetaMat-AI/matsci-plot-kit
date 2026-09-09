import { BandStructureChart, type BandStructureChartProps } from "./BandStructureChart";

export type PhononBandChartProps = Omit<BandStructureChartProps, "labels" | "title"> & {
  title?: string;
  labels?: BandStructureChartProps["labels"];
};

export function PhononBandChart({ title = "Phonon band structure", labels, ...props }: PhononBandChartProps) {
  return (
    <BandStructureChart
      {...props}
      title={title}
      labels={{ frequency: "Frequency (cm⁻¹)", y: "Frequency (cm⁻¹)", ...labels }}
      showMarkers={false}
    />
  );
}
