export type NumericValue = number | string;
export type PlotRange = [number, number];

export interface ChartAxisTick {
  value: number;
  label: string;
}

export interface ChartMarker {
  x: number;
  y: number;
  label?: string;
}

export interface BandSeries {
  id: string;
  label?: string;
  values: number[];
  color?: string;
}

export interface BandStructureChartData {
  x: number[];
  series: BandSeries[];
  ticks?: ChartAxisTick[];
  markers?: ChartMarker[];
}

export interface DensitySeries {
  id: string;
  label?: string;
  values: number[];
  color?: string;
  fill?: string;
}

export interface DensityOfStatesChartData {
  energy: number[];
  series: DensitySeries[];
}

export interface OpticalPoint {
  x: number;
  y: number;
}

export interface OpticalSeries {
  id: string;
  label?: string;
  points: OpticalPoint[];
  color?: string;
  dash?: string;
}

export interface MechanicalPolarPoint {
  angle: number;
  value: number;
}

export interface MechanicalPolarSeries {
  id?: string;
  label?: string;
  points: MechanicalPolarPoint[];
  color?: string;
  unit?: string;
}

export interface MechanicalPolarChartSet {
  youngModulus?: MechanicalPolarSeries | null;
  poissonRatio?: MechanicalPolarSeries | null;
  shearModulus?: MechanicalPolarSeries | null;
}

export interface ChartLabels {
  x?: string;
  y?: string;
  energy?: string;
  frequency?: string;
  density?: string;
  densityOfStates?: string;
  empty?: string;
  reset?: string;
  interactionHint?: string;
}

export interface ChartTheme {
  band?: string;
  marker?: string;
  grid?: string;
  axis?: string;
  axisText?: string;
  plotBackground?: string;
}

export interface BandStructurePayload {
  bands?: unknown;
  valence?: unknown;
  conduction?: unknown;
  x?: unknown;
  distances?: unknown;
  labels?: unknown;
  branches?: unknown;
  kpoints?: unknown;
  efermi?: NumericValue;
  fermi_energy?: NumericValue;
}

export interface DensityOfStatesPayload {
  energy?: unknown;
  energies?: unknown;
  total?: unknown;
  dos?: unknown;
  density?: unknown;
  series?: unknown;
  element_projected?: unknown;
  pdos?: unknown;
  efermi?: NumericValue;
  fermi_energy?: NumericValue;
  t?: unknown;
  element?: unknown;
}

export interface OpticalPayload {
  energy?: unknown;
  energies?: unknown;
  absorption?: unknown;
  absorption_coefficient?: unknown;
  absorptionCoefficient?: unknown;
  real?: unknown;
  imaginary?: unknown;
  dielectric_real?: unknown;
  dielectric_imaginary?: unknown;
  dielectric?: unknown;
  values?: unknown;
  data?: unknown;
}

export interface MechanicalPayload {
  [key: string]: unknown;
}
