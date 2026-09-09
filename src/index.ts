import "./styles.css";

export { ChartCard, ChartLegend } from "./components/ChartCard";
export type { ChartCardProps } from "./components/ChartCard";
export { ChartEmptyState } from "./components/ChartEmptyState";
export { MetricCard, MetricGrid } from "./components/MetricCard";
export { BandStructureChart, BandStructureLegend } from "./components/BandStructureChart";
export type { BandStructureChartProps } from "./components/BandStructureChart";
export { DensityOfStatesChart } from "./components/DensityOfStatesChart";
export type { DensityOfStatesChartProps } from "./components/DensityOfStatesChart";
export { ScientificChart } from "./components/ScientificChart";
export type { ScientificChartProps } from "./components/ScientificChart";
export { PhononBandChart } from "./components/PhononBandChart";
export type { PhononBandChartProps } from "./components/PhononBandChart";
export { OpticalSpectrumChart } from "./components/OpticalSpectrumChart";
export type { OpticalSpectrumChartProps } from "./components/OpticalSpectrumChart";
export { AbsorptionSpectrumChart } from "./components/AbsorptionSpectrumChart";
export type { AbsorptionSpectrumChartProps } from "./components/AbsorptionSpectrumChart";
export { DielectricFunctionChart, DielectricLegend } from "./components/DielectricFunctionChart";
export type { DielectricFunctionChartProps } from "./components/DielectricFunctionChart";
export { MechanicalPolarChart } from "./components/MechanicalPolarChart";
export type { MechanicalPolarChartProps } from "./components/MechanicalPolarChart";
export { MechanicalPropertyCharts } from "./components/MechanicalPropertyCharts";
export type { MechanicalPropertyChartsProps } from "./components/MechanicalPropertyCharts";

export {
  DEFAULT_ENERGY_WINDOW,
  getScientificYRange,
  normalizeBandStructureData,
  normalizeDensityOfStatesData,
  normalizePhononData,
  withDefaultScientificData,
} from "./data/scientific";
export type { BandNormalizationOptions } from "./data/scientific";
export { createOpticalSeries, normalizeOpticalData } from "./data/optical";
export type { OpticalChartData } from "./data/optical";
export { createMechanicalPolarSeries, normalizeMechanicalData } from "./data/mechanical";

export type {
  BandSeries,
  BandStructureChartData,
  ChartAxisTick,
  ChartLabels,
  ChartMarker,
  ChartTheme,
  DensityOfStatesChartData,
  DensitySeries,
  MechanicalPolarChartSet,
  MechanicalPolarPoint,
  MechanicalPolarSeries,
  NumericValue,
  OpticalPoint,
  OpticalSeries,
  PlotRange,
} from "./data/types";
