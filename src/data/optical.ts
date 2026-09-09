import { isRecord, toNumberArray, unwrapData } from "./utils";
import type { OpticalPoint, OpticalSeries } from "./types";

export interface OpticalChartData {
  absorption: OpticalSeries | null;
  dielectricReal: OpticalSeries | null;
  dielectricImaginary: OpticalSeries | null;
}

export function normalizeOpticalData(value: unknown): OpticalChartData {
  const payload = unwrapData(value);
  const energy = toNumberArray(payload.energy ?? payload.energies ?? payload.x);
  const absorption = pairSeries(
    energy,
    toNumberArray(payload.absorption ?? payload.absorption_coefficient ?? payload.absorptionCoefficient),
    "absorption",
    "Absorption coefficient",
  );
  const dielectric = isRecord(payload.dielectric) ? payload.dielectric : payload;
  const dielectricEnergy = toNumberArray(dielectric.energy ?? dielectric.energies ?? energy);
  const real = pairSeries(
    dielectricEnergy,
    toNumberArray(dielectric.real ?? dielectric.dielectric_real ?? dielectric.epsilon1),
    "real",
    "Real ε₁",
  );
  const imaginary = pairSeries(
    dielectricEnergy,
    toNumberArray(dielectric.imaginary ?? dielectric.dielectric_imaginary ?? dielectric.epsilon2),
    "imaginary",
    "Imaginary ε₂",
  );
  return { absorption, dielectricReal: real, dielectricImaginary: imaginary };
}

export function createOpticalSeries(
  id: string,
  points: OpticalPoint[],
  options: Pick<OpticalSeries, "label" | "color" | "dash"> = {},
): OpticalSeries {
  return { id, points, ...options };
}

function pairSeries(
  x: number[],
  y: number[],
  id: string,
  label: string,
): OpticalSeries | null {
  const length = Math.min(x.length, y.length);
  if (!length) return null;
  return {
    id,
    label,
    points: Array.from({ length }, (_, index) => ({ x: x[index], y: y[index] })),
  };
}
