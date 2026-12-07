import {
  createValidationResult,
  isFiniteNumber,
  type SchemaValidationIssue,
  type SchemaValidationResult,
} from './validation';

// @agent-extract-start:mechanical-schema
export interface MechanicalPolarPoint {
  /** In-plane polar angle θ in degrees (typically 0..360). */
  angleDeg: number;
  /** Signed directional property value (negative values denote auxetic response). */
  value: number;
}

export interface MechanicalPolarSeries {
  points: readonly MechanicalPolarPoint[];
  /** Physical unit (e.g. "N/m", "GPa", or "" for dimensionless Poisson's ratio). */
  unit?: string;
  label?: string;
}

export interface StiffnessTensor2D {
  c11: number;
  c12: number;
  c22: number;
  c66: number;
  c16?: number;
  c26?: number;
  unit?: string;
}

export interface MechanicalPolarData {
  youngsModulus?: MechanicalPolarSeries | null;
  poissonsRatio?: MechanicalPolarSeries | null;
  shearModulus?: MechanicalPolarSeries | null;
  stiffnessTensor?: StiffnessTensor2D | null;
}
// @agent-extract-end:mechanical-schema

export function validateMechanicalPolarSeries(
  data: unknown,
  rootPath = '$',
): SchemaValidationResult {
  const issues: SchemaValidationIssue[] = [];
  if (!data || typeof data !== 'object') {
    return createValidationResult([
      { path: rootPath, message: 'Expected MechanicalPolarSeries object.' },
    ]);
  }
  const record = data as Partial<MechanicalPolarSeries>;
  if (!Array.isArray(record.points) || record.points.length < 3) {
    issues.push({
      path: `${rootPath}.points`,
      message: 'Expected MechanicalPolarPoint[] with at least 3 points.',
    });
  } else {
    record.points.forEach((pt, idx) => {
      if (
        !pt ||
        typeof pt !== 'object' ||
        !isFiniteNumber(pt.angleDeg) ||
        !isFiniteNumber(pt.value)
      ) {
        issues.push({
          path: `${rootPath}.points[${idx}]`,
          message: 'Expected { angleDeg: number, value: number } with finite numbers.',
        });
      }
    });
  }
  return createValidationResult(issues);
}

export function validateMechanicalPolarData(data: unknown): SchemaValidationResult {
  const issues: SchemaValidationIssue[] = [];
  if (!data || typeof data !== 'object') {
    return createValidationResult([{ path: '$', message: 'Expected MechanicalPolarData object.' }]);
  }
  const record = data as Partial<MechanicalPolarData>;
  const seriesKeys = ['youngsModulus', 'poissonsRatio', 'shearModulus'] as const;
  let hasAny = false;
  for (const key of seriesKeys) {
    const entry = record[key];
    if (entry !== undefined && entry !== null) {
      hasAny = true;
      issues.push(...validateMechanicalPolarSeries(entry, key).issues);
    }
  }
  if (!hasAny && !record.stiffnessTensor) {
    issues.push({
      path: '$',
      message: 'At least one directional series or stiffnessTensor must be provided.',
    });
  }
  return createValidationResult(issues);
}
