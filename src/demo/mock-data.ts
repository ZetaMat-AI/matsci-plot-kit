import type { BandStructureChartData, DensityOfStatesChartData, MechanicalPolarChartSet, OpticalSeries } from "../data/types";

const steps = Array.from({ length: 121 }, (_, index) => index / 20);

export const mockBandStructure: BandStructureChartData = {
  x: steps,
  ticks: [
    { value: 0, label: "Γ" },
    { value: 1.5, label: "Y" },
    { value: 3, label: "Γ" },
    { value: 4.5, label: "R" },
    { value: 6, label: "Γ" },
  ],
  series: Array.from({ length: 11 }, (_, seriesIndex) => ({
    id: `band-${seriesIndex + 1}`,
    values: steps.map((x) => {
      const center = seriesIndex < 6 ? -2.9 + seriesIndex * 0.48 : 5.55 + (seriesIndex - 6) * 0.34;
      return center + 0.28 * Math.sin(x * 1.9 + seriesIndex * 0.7) + 0.1 * Math.cos(x * 4.2);
    }),
  })),
  markers: [
    { x: 0, y: -0.24, label: "VBM" },
    { x: 3.02, y: -0.2, label: "VBM" },
    { x: 4.5, y: 1.7, label: "CBM" },
  ],
};

export const mockDos: DensityOfStatesChartData = {
  energy: steps.map((_, index) => -4.5 + index * 0.095),
  series: [
    { id: "total", label: "Total DOS", values: steps.map((x) => 2 + 6 * Math.exp(-((x - 2.1) ** 2) / 0.26) + 15 * Math.exp(-((x - 4.4) ** 2) / 0.04)), fill: "rgba(75, 85, 99, 0.18)" },
    { id: "Br", label: "Br", values: steps.map((x) => 0.2 + 2.2 * Math.exp(-((x - 1.85) ** 2) / 0.3) + 4 * Math.exp(-((x - 4.45) ** 2) / 0.05)) },
    { id: "Cr", label: "Cr", values: steps.map((x) => 0.15 + 1.8 * Math.exp(-((x - 2.4) ** 2) / 0.28) + 3.4 * Math.exp(-((x - 4.3) ** 2) / 0.06)) },
  ],
};

const angles = Array.from({ length: 73 }, (_, index) => index * 5);
export const mockMechanical: MechanicalPolarChartSet = {
  youngModulus: { id: "youngModulus", label: "In-plane Young's modulus", unit: "GPa", color: "#e45858", points: angles.map((angle) => ({ angle, value: 132 + 7 * Math.cos((angle * Math.PI) / 90) })) },
  poissonRatio: { id: "poissonRatio", label: "Poisson ratio", points: angles.map((angle) => ({ angle, value: 0.24 + 0.025 * Math.sin((angle * Math.PI) / 90) })) },
  shearModulus: { id: "shearModulus", label: "Shear modulus", unit: "GPa", color: "#3979c9", points: angles.map((angle) => ({ angle, value: 68 + 4 * Math.sin((angle * Math.PI) / 90) ** 2 })) },
};

const opticalEnergy = Array.from({ length: 160 }, (_, index) => index * 0.4);
export const mockAbsorption: OpticalSeries = {
  id: "absorption",
  label: "Absorption coefficient",
  color: "#2f73d2",
  points: opticalEnergy.map((x) => ({ x, y: 200000 * Math.exp(-((x - 7) ** 2) / 12) + 1800000 * Math.exp(-((x - 18) ** 2) / 2.1) + 4500000 * Math.exp(-((x - 49) ** 2) / 0.08) })),
};

export const mockDielectricReal: OpticalSeries = {
  id: "real",
  label: "Real ε₁",
  color: "#2f73d2",
  points: opticalEnergy.map((x) => ({ x, y: 0.92 + 1.5 * Math.exp(-((x - 2.2) ** 2) / 0.08) + 0.18 * Math.exp(-((x - 46) ** 2) / 0.5) - 0.22 * Math.exp(-((x - 49) ** 2) / 0.07) })),
};

export const mockDielectricImaginary: OpticalSeries = {
  id: "imaginary",
  label: "Imaginary ε₂",
  color: "#d46868",
  dash: "5 4",
  points: opticalEnergy.map((x) => ({ x, y: 1.9 * Math.exp(-((x - 2.8) ** 2) / 0.55) + 0.72 * Math.exp(-((x - 6.7) ** 2) / 2.8) + 1.9 * Math.exp(-((x - 49) ** 2) / 0.05) })),
};
