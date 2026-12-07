import {
  createValidationResult,
  isFiniteNumber,
  isNullableFiniteNumber,
  type SchemaValidationIssue,
  type SchemaValidationResult,
} from './validation';

import { EV_NM_CONVERSION_CONSTANT } from './constants';
export { EV_NM_CONVERSION_CONSTANT };

// @agent-extract-start:optical-schema

export interface OpticalSpectrumPoint {
  /** Photon energy in eV. */
  energyEv: number;
  /** Optional photon wavelength in nm (derived as 1239.84193 / energyEv if omitted). */
  wavelengthNm?: number;
  /** In-plane x-axis optical absorption coefficient/intensity. */
  absorbX: number | null;
  /** In-plane y-axis optical absorption coefficient/intensity. */
  absorbY: number | null;
  /** Optional absorption anisotropy ratio α_x / α_y. */
  anisotropyRatio?: number | null;
}

export interface OpticalSpectrumData {
  points: readonly OpticalSpectrumPoint[];
  /** Explicit absorption unit label if known (omit rather than inventing units). */
  absorptionUnit?: string;
  energyUnit?: 'eV';
  wavelengthUnit?: 'nm';
}
// @agent-extract-end:optical-schema

export function validateOpticalSpectrumData(data: unknown): SchemaValidationResult {
  const issues: SchemaValidationIssue[] = [];
  if (!data || typeof data !== 'object') {
    return createValidationResult([{ path: '$', message: 'Expected OpticalSpectrumData object.' }]);
  }
  const record = data as Partial<OpticalSpectrumData>;
  if (!Array.isArray(record.points) || record.points.length === 0) {
    issues.push({ path: 'points', message: 'Expected non-empty OpticalSpectrumPoint[] array.' });
    return createValidationResult(issues);
  }
  record.points.forEach((pt, idx) => {
    if (!pt || typeof pt !== 'object') {
      issues.push({ path: `points[${idx}]`, message: 'Expected OpticalSpectrumPoint object.' });
      return;
    }
    if (!isFiniteNumber(pt.energyEv)) {
      issues.push({ path: `points[${idx}].energyEv`, message: 'Expected finite number.' });
    }
    if (pt.wavelengthNm !== undefined && !isFiniteNumber(pt.wavelengthNm)) {
      issues.push({ path: `points[${idx}].wavelengthNm`, message: 'Expected finite number.' });
    }
    if (!isNullableFiniteNumber(pt.absorbX)) {
      issues.push({ path: `points[${idx}].absorbX`, message: 'Expected finite number or null.' });
    }
    if (!isNullableFiniteNumber(pt.absorbY)) {
      issues.push({ path: `points[${idx}].absorbY`, message: 'Expected finite number or null.' });
    }
    if (pt.anisotropyRatio !== undefined && !isNullableFiniteNumber(pt.anisotropyRatio)) {
      issues.push({
        path: `points[${idx}].anisotropyRatio`,
        message: 'Expected finite number or null.',
      });
    }
  });
  return createValidationResult(issues);
}
