import type { HighSymmetryTick } from './electronic';
import {
  createValidationResult,
  isFiniteNumber,
  isNullableFiniteNumber,
  type SchemaValidationIssue,
  type SchemaValidationResult,
} from './validation';

import { THZ_TO_CM1 } from './constants';
export { THZ_TO_CM1 };

// @agent-extract-start:phonon-schema
export type PhononFrequencyUnit = 'THz' | 'cm-1';

export interface PhononBranchSeries {
  id: string;
  values: readonly (number | null)[];
  label?: string;
  color?: string;
}

export interface PhononDispersionData {
  qDistances: readonly number[];
  branches: readonly PhononBranchSeries[];
  highSymmetryTicks?: readonly HighSymmetryTick[];
  breakIndices?: readonly number[];
  unit: PhononFrequencyUnit;
}

export interface PhononDosSeries {
  id: string;
  label?: string;
  values: readonly (number | null)[];
  isTotal?: boolean;
  color?: string;
  fillColor?: string;
}

export interface PhononDosData {
  frequencies: readonly number[];
  series: readonly PhononDosSeries[];
  unit: PhononFrequencyUnit;
  densityUnit?: string;
}

export interface PhononBandDosData {
  dispersion?: PhononDispersionData | null;
  dos?: PhononDosData | null;
}
// @agent-extract-end:phonon-schema

function isPhononUnit(value: unknown): value is PhononFrequencyUnit {
  return value === 'THz' || value === 'cm-1';
}

export function validatePhononDispersionData(data: unknown): SchemaValidationResult {
  const issues: SchemaValidationIssue[] = [];
  if (!data || typeof data !== 'object') {
    return createValidationResult([
      { path: '$', message: 'Expected PhononDispersionData object.' },
    ]);
  }
  const record = data as Partial<PhononDispersionData>;
  if (!isPhononUnit(record.unit)) {
    issues.push({ path: 'unit', message: 'Expected unit to be "THz" or "cm-1".' });
  }
  if (!Array.isArray(record.qDistances) || record.qDistances.length === 0) {
    issues.push({ path: 'qDistances', message: 'Expected non-empty number[] array.' });
  } else if (!record.qDistances.every(isFiniteNumber)) {
    issues.push({ path: 'qDistances', message: 'All qDistances entries must be finite numbers.' });
  }

  if (!Array.isArray(record.branches) || record.branches.length === 0) {
    issues.push({ path: 'branches', message: 'Expected non-empty PhononBranchSeries[] array.' });
  } else {
    const expectedLen = Array.isArray(record.qDistances) ? record.qDistances.length : 0;
    record.branches.forEach((branch, index) => {
      if (!branch || typeof branch !== 'object') {
        issues.push({ path: `branches[${index}]`, message: 'Expected PhononBranchSeries object.' });
        return;
      }
      if (typeof branch.id !== 'string' || branch.id.length === 0) {
        issues.push({ path: `branches[${index}].id`, message: 'Expected non-empty string id.' });
      }
      if (!Array.isArray(branch.values)) {
        issues.push({
          path: `branches[${index}].values`,
          message: 'Expected (number | null)[] array.',
        });
      } else {
        if (expectedLen > 0 && branch.values.length !== expectedLen) {
          issues.push({
            path: `branches[${index}].values`,
            message: `Length ${branch.values.length} must match qDistances length ${expectedLen}.`,
          });
        }
        if (!branch.values.every(isNullableFiniteNumber)) {
          issues.push({
            path: `branches[${index}].values`,
            message: 'All branch values must be finite numbers or null.',
          });
        }
      }
    });
  }

  return createValidationResult(issues);
}

export function validatePhononDosData(data: unknown): SchemaValidationResult {
  const issues: SchemaValidationIssue[] = [];
  if (!data || typeof data !== 'object') {
    return createValidationResult([{ path: '$', message: 'Expected PhononDosData object.' }]);
  }
  const record = data as Partial<PhononDosData>;
  if (!isPhononUnit(record.unit)) {
    issues.push({ path: 'unit', message: 'Expected unit to be "THz" or "cm-1".' });
  }
  if (!Array.isArray(record.frequencies) || record.frequencies.length === 0) {
    issues.push({ path: 'frequencies', message: 'Expected non-empty number[] array.' });
  } else if (!record.frequencies.every(isFiniteNumber)) {
    issues.push({
      path: 'frequencies',
      message: 'All frequencies entries must be finite numbers.',
    });
  }
  if (!Array.isArray(record.series) || record.series.length === 0) {
    issues.push({ path: 'series', message: 'Expected non-empty PhononDosSeries[] array.' });
  } else {
    const expectedLen = Array.isArray(record.frequencies) ? record.frequencies.length : 0;
    record.series.forEach((s, index) => {
      if (!s || typeof s !== 'object') {
        issues.push({ path: `series[${index}]`, message: 'Expected PhononDosSeries object.' });
        return;
      }
      if (!Array.isArray(s.values) || (expectedLen > 0 && s.values.length !== expectedLen)) {
        issues.push({
          path: `series[${index}].values`,
          message: `Expected (number | null)[] matching frequencies length ${expectedLen}.`,
        });
      } else if (!s.values.every(isNullableFiniteNumber)) {
        issues.push({
          path: `series[${index}].values`,
          message: 'All DOS values must be finite numbers or null.',
        });
      }
    });
  }

  return createValidationResult(issues);
}
