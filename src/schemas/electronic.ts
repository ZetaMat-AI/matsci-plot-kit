import {
  createValidationResult,
  isFiniteNumber,
  isNullableFiniteNumber,
  type SchemaValidationIssue,
  type SchemaValidationResult,
} from './validation';

// @agent-extract-start:electronic-schema
export interface HighSymmetryTick {
  /** Coordinate along the k/q path axis. */
  position: number;
  /** Display label (e.g. "Γ", "M", "K", "X|Y"). */
  label: string;
}

export interface BandSeries {
  id: string;
  /** Band energies in eV (Fermi-shifted to 0 by convention), aligned with `kDistances`. */
  values: readonly (number | null)[];
  spin?: 'up' | 'down' | null;
  socGroup?: 'bandA' | 'bandB' | null;
  label?: string;
  color?: string;
}

export interface BandEdgeMarker {
  x: number;
  y: number;
  kind: 'vbm' | 'cbm' | 'custom';
  label?: string;
}

export interface BandStructureData {
  /** Monotonic cumulative k-path coordinates. */
  kDistances: readonly number[];
  /** Individual electronic band curves aligned with `kDistances`. */
  series: readonly BandSeries[];
  highSymmetryTicks?: readonly HighSymmetryTick[];
  /** Indices where path branches are discontinuous (split trace without vertical jump). */
  breakIndices?: readonly number[];
  markers?: readonly BandEdgeMarker[];
  fermiEnergy?: number;
  bandGap?: number | null;
  spinPolarized?: boolean;
  socSplit?: boolean;
  energyUnit?: 'eV';
}

export interface DosSeries {
  id: string;
  label?: string;
  /** DOS intensity values aligned with `energies`. Negative values denote spin-down channel when signed. */
  values: readonly (number | null)[];
  spin?: 'up' | 'down' | null;
  isTotal?: boolean;
  color?: string;
  fillColor?: string;
}

export interface DensityOfStatesData {
  /** Energy grid in eV (Fermi-shifted to 0 by convention). */
  energies: readonly number[];
  series: readonly DosSeries[];
  fermiEnergy?: number;
  spinPolarized?: boolean;
  energyUnit?: 'eV';
  densityUnit?: string;
}

export interface BandDosData {
  band?: BandStructureData | null;
  dos?: DensityOfStatesData | null;
}
// @agent-extract-end:electronic-schema

export function validateBandStructureData(data: unknown): SchemaValidationResult {
  const issues: SchemaValidationIssue[] = [];
  if (!data || typeof data !== 'object') {
    return createValidationResult([{ path: '$', message: 'Expected BandStructureData object.' }]);
  }
  const record = data as Partial<BandStructureData>;
  if (!Array.isArray(record.kDistances) || record.kDistances.length === 0) {
    issues.push({ path: 'kDistances', message: 'Expected non-empty number[] array.' });
  } else if (!record.kDistances.every(isFiniteNumber)) {
    issues.push({ path: 'kDistances', message: 'All kDistances entries must be finite numbers.' });
  }

  if (!Array.isArray(record.series) || record.series.length === 0) {
    issues.push({ path: 'series', message: 'Expected non-empty BandSeries[] array.' });
  } else {
    const expectedLen = Array.isArray(record.kDistances) ? record.kDistances.length : 0;
    record.series.forEach((s, index) => {
      if (!s || typeof s !== 'object') {
        issues.push({ path: `series[${index}]`, message: 'Expected BandSeries object.' });
        return;
      }
      if (typeof s.id !== 'string' || s.id.length === 0) {
        issues.push({ path: `series[${index}].id`, message: 'Expected non-empty string id.' });
      }
      if (!Array.isArray(s.values)) {
        issues.push({
          path: `series[${index}].values`,
          message: 'Expected (number | null)[] array.',
        });
      } else {
        if (expectedLen > 0 && s.values.length !== expectedLen) {
          issues.push({
            path: `series[${index}].values`,
            message: `Length ${s.values.length} must match kDistances length ${expectedLen}.`,
          });
        }
        if (!s.values.every(isNullableFiniteNumber)) {
          issues.push({
            path: `series[${index}].values`,
            message: 'All values must be finite numbers or null.',
          });
        }
      }
    });
  }

  return createValidationResult(issues);
}

export function validateDensityOfStatesData(data: unknown): SchemaValidationResult {
  const issues: SchemaValidationIssue[] = [];
  if (!data || typeof data !== 'object') {
    return createValidationResult([{ path: '$', message: 'Expected DensityOfStatesData object.' }]);
  }
  const record = data as Partial<DensityOfStatesData>;
  if (!Array.isArray(record.energies) || record.energies.length === 0) {
    issues.push({ path: 'energies', message: 'Expected non-empty number[] array.' });
  } else if (!record.energies.every(isFiniteNumber)) {
    issues.push({ path: 'energies', message: 'All energies entries must be finite numbers.' });
  }

  if (!Array.isArray(record.series) || record.series.length === 0) {
    issues.push({ path: 'series', message: 'Expected non-empty DosSeries[] array.' });
  } else {
    const expectedLen = Array.isArray(record.energies) ? record.energies.length : 0;
    record.series.forEach((s, index) => {
      if (!s || typeof s !== 'object') {
        issues.push({ path: `series[${index}]`, message: 'Expected DosSeries object.' });
        return;
      }
      if (typeof s.id !== 'string' || s.id.length === 0) {
        issues.push({ path: `series[${index}].id`, message: 'Expected non-empty string id.' });
      }
      if (!Array.isArray(s.values)) {
        issues.push({
          path: `series[${index}].values`,
          message: 'Expected (number | null)[] array.',
        });
      } else {
        if (expectedLen > 0 && s.values.length !== expectedLen) {
          issues.push({
            path: `series[${index}].values`,
            message: `Length ${s.values.length} must match energies length ${expectedLen}.`,
          });
        }
        if (!s.values.every(isNullableFiniteNumber)) {
          issues.push({
            path: `series[${index}].values`,
            message: 'All values must be finite numbers or null.',
          });
        }
      }
    });
  }

  return createValidationResult(issues);
}
