import {
  createValidationResult,
  isFiniteNumber,
  type SchemaValidationIssue,
  type SchemaValidationResult,
} from './validation';

// @agent-extract-start:phase-diagram-schema
export type PhaseStabilityStatus = 'stable' | 'metastable' | 'other';

export interface BinaryPhasePoint {
  id: string;
  materialId?: string;
  formula: string;
  /** Atomic fraction of the x-axis element in [0, 1]. */
  composition: number;
  /** Formation energy per atom (eV/atom). */
  formationEnergy: number;
  /** Energy above convex hull (eV/atom, >= 0). */
  energyAboveHull: number;
  status: PhaseStabilityStatus;
  spaceGroup?: string;
  elementReference?: boolean;
  hullVertex?: boolean;
}

export interface BinaryHullSegment {
  startPointId: string;
  startX: number;
  startEnergy: number;
  endPointId: string;
  endX: number;
  endEnergy: number;
}

export interface BinaryPhaseDiagramData {
  dimension: 2;
  elements: readonly [string, string];
  xAxisElement?: string;
  points: readonly BinaryPhasePoint[];
  /** Precomputed lower convex hull line segments; if omitted, 2D renderer can compute lower hull. */
  hullSegments?: readonly BinaryHullSegment[];
  metastableThresholdMev?: number;
  energyUnit?: string;
}

export interface MulticomponentPhasePoint {
  id: string;
  materialId?: string;
  formula: string;
  /** Barycentric atomic fractions aligned with `elements`, summing to 1. */
  fractions: readonly number[];
  /** Formation energy per atom (eV/atom). */
  formationEnergy: number;
  /** Energy above convex hull (eV/atom, >= 0). */
  energyAboveHull: number;
  status: PhaseStabilityStatus;
  spaceGroup?: string;
  elementReference?: boolean;
  hullVertex?: boolean;
}

export interface PhaseHullFacet {
  /** Vertex point IDs referencing `points[].id`. 3 IDs for ternary triangles, 4 IDs for quaternary cells. */
  pointIds: readonly string[];
}

export interface TernaryPhaseDiagramData {
  dimension: 3;
  elements: readonly [string, string, string];
  points: readonly MulticomponentPhasePoint[];
  hullFacets: readonly PhaseHullFacet[];
  metastableThresholdMev?: number;
  energyUnit?: string;
}

export interface QuaternaryPhaseDiagramData {
  dimension: 4;
  elements: readonly [string, string, string, string];
  points: readonly MulticomponentPhasePoint[];
  hullCells: readonly PhaseHullFacet[];
  boundaryFacets?: readonly PhaseHullFacet[];
  metastableThresholdMev?: number;
  energyUnit?: string;
}

export type PhaseDiagramData =
  | BinaryPhaseDiagramData
  | TernaryPhaseDiagramData
  | QuaternaryPhaseDiagramData;
// @agent-extract-end:phase-diagram-schema

function isPhaseStatus(value: unknown): value is PhaseStabilityStatus {
  return value === 'stable' || value === 'metastable' || value === 'other';
}

export function validateBinaryPhaseDiagramData(data: unknown): SchemaValidationResult {
  const issues: SchemaValidationIssue[] = [];
  if (!data || typeof data !== 'object') {
    return createValidationResult([
      { path: '$', message: 'Expected BinaryPhaseDiagramData object.' },
    ]);
  }
  const record = data as Partial<BinaryPhaseDiagramData>;
  if (record.dimension !== 2) {
    issues.push({ path: 'dimension', message: 'Expected dimension === 2.' });
  }
  if (!Array.isArray(record.elements) || record.elements.length !== 2) {
    issues.push({ path: 'elements', message: 'Expected tuple of 2 element symbols.' });
  }
  if (!Array.isArray(record.points)) {
    issues.push({ path: 'points', message: 'Expected BinaryPhasePoint[] array.' });
  } else {
    record.points.forEach((pt, idx) => {
      if (!pt || typeof pt !== 'object') {
        issues.push({ path: `points[${idx}]`, message: 'Expected BinaryPhasePoint object.' });
        return;
      }
      if (typeof pt.id !== 'string' || !pt.id) {
        issues.push({ path: `points[${idx}].id`, message: 'Expected non-empty string id.' });
      }
      if (!isFiniteNumber(pt.composition) || pt.composition < -1e-6 || pt.composition > 1 + 1e-6) {
        issues.push({
          path: `points[${idx}].composition`,
          message: 'Expected composition in [0, 1].',
        });
      }
      if (!isFiniteNumber(pt.formationEnergy)) {
        issues.push({ path: `points[${idx}].formationEnergy`, message: 'Expected finite number.' });
      }
      if (!isFiniteNumber(pt.energyAboveHull)) {
        issues.push({ path: `points[${idx}].energyAboveHull`, message: 'Expected finite number.' });
      }
      if (!isPhaseStatus(pt.status)) {
        issues.push({
          path: `points[${idx}].status`,
          message: 'Expected "stable" | "metastable" | "other".',
        });
      }
    });
  }
  return createValidationResult(issues);
}

export function validateMulticomponentPhaseDiagramData(data: unknown): SchemaValidationResult {
  const issues: SchemaValidationIssue[] = [];
  if (!data || typeof data !== 'object') {
    return createValidationResult([
      { path: '$', message: 'Expected Ternary or Quaternary PhaseDiagramData object.' },
    ]);
  }
  const record = data as Partial<{
    dimension: unknown;
    elements: unknown;
    points: Partial<MulticomponentPhasePoint>[];
    hullFacets: unknown;
    hullCells: unknown;
  }>;
  const dim = record.dimension;
  if (dim !== 3 && dim !== 4) {
    issues.push({ path: 'dimension', message: 'Expected dimension === 3 or 4.' });
    return createValidationResult(issues);
  }
  if (!Array.isArray(record.elements) || record.elements.length !== dim) {
    issues.push({ path: 'elements', message: `Expected ${dim} element symbols.` });
  }
  if (!Array.isArray(record.points)) {
    issues.push({ path: 'points', message: 'Expected MulticomponentPhasePoint[] array.' });
  } else {
    record.points.forEach((pt, idx) => {
      if (!pt || typeof pt !== 'object') {
        issues.push({
          path: `points[${idx}]`,
          message: 'Expected MulticomponentPhasePoint object.',
        });
        return;
      }
      if (typeof pt.id !== 'string' || !pt.id) {
        issues.push({ path: `points[${idx}].id`, message: 'Expected non-empty string id.' });
      }
      if (
        !Array.isArray(pt.fractions) ||
        pt.fractions.length !== dim ||
        !pt.fractions.every(isFiniteNumber)
      ) {
        issues.push({
          path: `points[${idx}].fractions`,
          message: `Expected ${dim} finite barycentric fractions.`,
        });
      }
      if (!isFiniteNumber(pt.formationEnergy)) {
        issues.push({ path: `points[${idx}].formationEnergy`, message: 'Expected finite number.' });
      }
      if (!isFiniteNumber(pt.energyAboveHull)) {
        issues.push({ path: `points[${idx}].energyAboveHull`, message: 'Expected finite number.' });
      }
      if (!isPhaseStatus(pt.status)) {
        issues.push({
          path: `points[${idx}].status`,
          message: 'Expected "stable" | "metastable" | "other".',
        });
      }
    });
  }
  if (dim === 3 && !Array.isArray(record.hullFacets)) {
    issues.push({ path: 'hullFacets', message: 'Expected PhaseHullFacet[] array for ternary.' });
  }
  if (dim === 4 && !Array.isArray(record.hullCells)) {
    issues.push({ path: 'hullCells', message: 'Expected PhaseHullFacet[] array for quaternary.' });
  }
  return createValidationResult(issues);
}

export function validatePhaseDiagramData(data: unknown): SchemaValidationResult {
  if (!data || typeof data !== 'object') {
    return createValidationResult([{ path: '$', message: 'Expected PhaseDiagramData object.' }]);
  }
  const dim = (data as { dimension?: unknown }).dimension;
  if (dim === 2) return validateBinaryPhaseDiagramData(data);
  if (dim === 3 || dim === 4) return validateMulticomponentPhaseDiagramData(data);
  return createValidationResult([
    { path: 'dimension', message: 'Expected dimension to be 2, 3, or 4.' },
  ]);
}
