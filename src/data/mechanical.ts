import { isRecord, normalizeKey, toFiniteNumber, toNumberArray, unwrapData } from "./utils";
import type { MechanicalPayload, MechanicalPolarChartSet, MechanicalPolarPoint, MechanicalPolarSeries } from "./types";

const ANGLE_KEYS = ["angle", "angles", "theta", "degree", "degrees", "direction"];
const VALUE_KEYS = ["value", "values", "data", "y", "magnitude", "modulus"];

export function normalizeMechanicalData(value: unknown): MechanicalPolarChartSet {
  const section = unwrapData(value) as MechanicalPayload;
  const stiffness = findInPlaneStiffness(section);
  const derived = stiffness ? deriveDirectionalSeries(stiffness) : null;
  return {
    youngModulus:
      findDirectionalSeries(section, ["young_modulus", "youngModulus", "in_plane_young_modulus", "inPlaneYoungModulus"]) ??
      (derived ? { id: "youngModulus", label: "In-plane Young's modulus", points: derived.youngModulus } : null),
    poissonRatio:
      findDirectionalSeries(section, ["poisson_ratio", "poissonRatio"]) ??
      (derived ? { id: "poissonRatio", label: "Poisson ratio", points: derived.poissonRatio } : null),
    shearModulus:
      findDirectionalSeries(section, ["shear_modulus", "shearModulus", "in_plane_shear_modulus", "inPlaneShearModulus"]) ??
      (derived ? { id: "shearModulus", label: "In-plane shear modulus", points: derived.shearModulus } : null),
  };
}

export function createMechanicalPolarSeries(
  id: string,
  values: number[] | MechanicalPolarPoint[],
  options: Pick<MechanicalPolarSeries, "label" | "color" | "unit"> = {},
): MechanicalPolarSeries {
  const points = values.every((item) => typeof item === "number")
    ? values.map((value, index) => ({ angle: (index / Math.max(values.length, 1)) * 360, value: value as number }))
    : (values as MechanicalPolarPoint[]);
  return { id, points: normalizePolarPoints(points), ...options };
}

function findDirectionalSeries(section: MechanicalPayload, aliases: string[]): MechanicalPolarSeries | null {
  const aliasSet = new Set(aliases.map(normalizeKey));
  const roots: unknown[] = [
    section,
    section.directional_properties,
    section.directionalProperties,
    section.anisotropy,
    section.elastic_constants_cij,
    section.elasticConstantsCij,
    section.stiffness_tensor,
    section.stiffnessTensor,
  ];
  for (const root of roots) {
    const series = findSeriesInValue(root, aliasSet, 0);
    if (series) return series;
  }
  return null;
}

function findSeriesInValue(value: unknown, aliases: Set<string>, depth: number): MechanicalPolarSeries | null {
  if (depth > 4 || value === null || value === undefined) return null;
  if (Array.isArray(value)) return parseDirectionalArray(value, aliases);
  if (!isRecord(value)) return null;
  const parallel = parseParallelSeries(value, aliases);
  if (parallel) return parallel;
  const numericObject = parseNumericObject(value);
  if (numericObject) return numericObject;
  for (const [key, child] of Object.entries(value)) {
    if (aliases.has(normalizeKey(key)) || normalizeKey(key).includes("angle") || normalizeKey(key).includes("direction")) {
      const series = findSeriesInValue(child, aliases, depth + 1);
      if (series) return series;
    }
  }
  return null;
}

function parseParallelSeries(value: Record<string, unknown>, aliases: Set<string>): MechanicalPolarSeries | null {
  const angles = getArrayByKeys(value, ANGLE_KEYS);
  const values = getArrayByKeys(value, [...aliases, ...VALUE_KEYS]);
  if (!values?.length) return null;
  const numericValues = values.map((item) => toFiniteNumber(item, null));
  if (numericValues.some((item) => item === null)) return null;
  const numericAngles = angles?.map((item) => toFiniteNumber(item, null));
  if (numericAngles?.some((item) => item === null)) return null;
  return { points: normalizePolarPoints((numericValues as number[]).map((item, index) => ({ angle: numericAngles?.[index] ?? (index / values.length) * 360, value: item }))) };
}

function parseDirectionalArray(values: unknown[], aliases: Set<string>): MechanicalPolarSeries | null {
  const numericValues = values.map((item) => toFiniteNumber(item, null));
  if (numericValues.length >= 3 && numericValues.every((item) => item !== null)) {
    return { points: normalizePolarPoints((numericValues as number[]).map((value, index) => ({ angle: (index / values.length) * 360, value }))) };
  }
  const points = values
    .filter(isRecord)
    .map((item, index) => {
      const rawValue = getValueByKeys(item, [...aliases, ...VALUE_KEYS]);
      const pointValue = scalar(rawValue);
      const angle = toFiniteNumber(getValueByKeys(item, ANGLE_KEYS), index * 5);
      return pointValue === null || angle === null ? null : { angle, value: pointValue };
    })
    .filter((point): point is MechanicalPolarPoint => point !== null);
  return points.length >= 3 ? { points: normalizePolarPoints(points) } : null;
}

function parseNumericObject(value: Record<string, unknown>): MechanicalPolarSeries | null {
  const points = Object.entries(value)
    .map(([angle, rawValue]) => {
      const numericAngle = toFiniteNumber(angle, null);
      const numericValue = toFiniteNumber(rawValue, null);
      return numericAngle === null || numericValue === null ? null : { angle: numericAngle, value: numericValue };
    })
    .filter((point): point is MechanicalPolarPoint => point !== null);
  return points.length >= 3 ? { points: normalizePolarPoints(points) } : null;
}

function findInPlaneStiffness(section: MechanicalPayload): { c11: number; c12: number; c22: number; c66: number } | null {
  const roots = [section.elastic_constants_cij, section.elasticConstantsCij, section.stiffness_tensor, section.stiffnessTensor];
  for (const root of roots) {
    const named = readNamedStiffness(root);
    if (named) return named;
    const matrix = readMatrixStiffness(root);
    if (matrix) return matrix;
  }
  return null;
}

function readNamedStiffness(value: unknown) {
  if (!isRecord(value)) return null;
  const numbers = new Map<string, number>();
  for (const [key, child] of Object.entries(value)) {
    const number = scalar(child);
    if (number !== null) numbers.set(normalizeKey(key), number);
  }
  const get = (...keys: string[]) => keys.map(normalizeKey).map((key) => numbers.get(key)).find((item): item is number => item !== undefined) ?? null;
  const c11 = get("c11", "11");
  const c12 = get("c12", "12", "21");
  const c22 = get("c22", "22");
  let c66 = get("c66", "66");
  if (c11 === null || c12 === null || c22 === null || c11 <= 0 || c22 <= 0) return null;
  c66 ??= (c11 - c12) / 2;
  return c66 > 0 ? { c11, c12, c22, c66 } : null;
}

function readMatrixStiffness(value: unknown) {
  const matrix = findNumericMatrix(value);
  if (!matrix || matrix.length < 3) return null;
  const c11 = matrix[0]?.[0];
  const c12 = matrix[0]?.[1];
  const c22 = matrix[1]?.[1];
  const c66 = matrix.length >= 6 ? matrix[5]?.[5] : matrix[2]?.[2];
  return c11 && c12 !== undefined && c22 && c66 && c11 > 0 && c22 > 0 && c66 > 0 ? { c11, c12, c22, c66 } : null;
}

function findNumericMatrix(value: unknown, depth = 0): number[][] | null {
  if (depth > 3) return null;
  if (Array.isArray(value)) {
    const rows = value.map((row) => (Array.isArray(row) ? row.map((item) => toFiniteNumber(item, null)) : []));
    if (rows.length >= 3 && rows.every((row) => row.length >= 3 && row.every((item) => item !== null))) return rows as number[][];
    return null;
  }
  if (!isRecord(value)) return null;
  for (const key of ["matrix", "values", "data", "array", "tensor"]) {
    const matrix = findNumericMatrix(value[key], depth + 1);
    if (matrix) return matrix;
  }
  return null;
}

function deriveDirectionalSeries(stiffness: { c11: number; c12: number; c22: number; c66: number }) {
  const determinant = stiffness.c11 * stiffness.c22 - stiffness.c12 ** 2;
  if (determinant <= 0) return null;
  const compliance = { s11: stiffness.c22 / determinant, s12: -stiffness.c12 / determinant, s22: stiffness.c11 / determinant, s66: 1 / stiffness.c66 };
  const series = Array.from({ length: 73 }, (_, index) => index * 5).map((angle) => {
    const radians = (angle * Math.PI) / 180;
    const c = Math.cos(radians);
    const s = Math.sin(radians);
    const strain = applyCompliance(compliance, [c ** 2, s ** 2, c * s]);
    const longitudinal = c ** 2 * strain[0] + s ** 2 * strain[1] + c * s * strain[2];
    const transverse = s ** 2 * strain[0] + c ** 2 * strain[1] - c * s * strain[2];
    const shearStress = [-2 * c * s, 2 * c * s, c ** 2 - s ** 2];
    const shearStrain = applyCompliance(compliance, shearStress);
    const transverseShear = 2 * (c * (-s * shearStrain[0] + (c * shearStrain[2]) / 2) + s * ((-s * shearStrain[2]) / 2 + c * shearStrain[1]));
    return { angle, young: 1 / longitudinal, poisson: -transverse / longitudinal, shear: 1 / transverseShear };
  });
  if (series.some((point) => [point.young, point.poisson, point.shear].some((value) => !Number.isFinite(value)))) return null;
  return {
    youngModulus: series.map(({ angle, young }) => ({ angle, value: young })),
    poissonRatio: series.map(({ angle, poisson }) => ({ angle, value: poisson })),
    shearModulus: series.map(({ angle, shear }) => ({ angle, value: shear })),
  };
}

function applyCompliance(compliance: { s11: number; s12: number; s22: number; s66: number }, stress: number[]) {
  return [compliance.s11 * stress[0] + compliance.s12 * stress[1], compliance.s12 * stress[0] + compliance.s22 * stress[1], compliance.s66 * stress[2]];
}

function scalar(value: unknown): number | null {
  const direct = toFiniteNumber(value, null);
  if (direct !== null) return direct;
  if (!isRecord(value)) return null;
  for (const key of ["value", "val", "number", "average", "mean", "in_plane_average", "inPlaneAverage", "x"]) {
    const nested = toFiniteNumber(value[key], null);
    if (nested !== null) return nested;
  }
  return null;
}

function normalizePolarPoints(points: MechanicalPolarPoint[]): MechanicalPolarPoint[] {
  const maxAngle = Math.max(...points.map((point) => Math.abs(point.angle)), 0);
  const angleScale = maxAngle > 0 && maxAngle <= Math.PI * 2.1 ? 180 / Math.PI : 1;
  return points.map((point) => ({ angle: (((point.angle * angleScale) % 360) + 360) % 360, value: point.value })).sort((first, second) => first.angle - second.angle);
}

function getArrayByKeys(value: Record<string, unknown>, keys: string[]) {
  const child = getValueByKeys(value, keys);
  return Array.isArray(child) ? child : null;
}

function getValueByKeys(value: Record<string, unknown>, keys: Iterable<string>) {
  const normalizedKeys = new Set(Array.from(keys).map(normalizeKey));
  for (const [key, child] of Object.entries(value)) {
    if (normalizedKeys.has(normalizeKey(key))) return child;
  }
  return null;
}
