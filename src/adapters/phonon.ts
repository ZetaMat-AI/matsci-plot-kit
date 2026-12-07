import type { HighSymmetryTick } from '../schemas/electronic';
import type {
  PhononBranchSeries,
  PhononDispersionData,
  PhononDosData,
  PhononDosSeries,
  PhononFrequencyUnit,
} from '../schemas/phonon';
import {
  formatSymmetrySymbol,
  isPlainRecord,
  toFiniteNumber,
  toNullableNumberArray,
  toNumberArray,
  unwrapDatasetPayload,
} from './utils';

export interface AdaptPhononOptions {
  unit?: PhononFrequencyUnit;
}

function detectPhononUnit(rawUnit: unknown, fallback: PhononFrequencyUnit): PhononFrequencyUnit {
  if (typeof rawUnit === 'string') {
    const lower = rawUnit.toLowerCase();
    if (lower.includes('cm')) return 'cm-1';
    if (lower.includes('thz')) return 'THz';
  }
  return fallback;
}

function transposeIfQPointMajor(
  matrix: Array<Array<number | null>>,
  qCount: number,
): Array<Array<number | null>> {
  if (matrix.length === 0) return [];
  const firstRowLen = matrix[0].length;
  // If rows === qCount and cols !== qCount, transpose to branch-major [branchIndex][qIndex]
  if (matrix.length === qCount && firstRowLen > 0 && firstRowLen !== qCount) {
    return Array.from({ length: firstRowLen }, (_, b) => matrix.map((row) => row[b] ?? null));
  }
  return matrix;
}

/**
 * Adapts BOTH `ml2ddb-cloud` remapped (`{ frequencies, x, qpoints, frequency_unit, kpath }`)
 * AND raw (`{ data: { frequencies_thz, distance, qpoints_frac }, kpath }`) phonon dispersion payloads.
 */
export function adaptPhononDispersion(
  raw: unknown,
  options: AdaptPhononOptions = {},
): PhononDispersionData | null {
  const unwrapped = unwrapDatasetPayload(raw);
  if (!isPlainRecord(unwrapped)) return null;

  const inner = isPlainRecord(unwrapped.data) ? unwrapped.data : unwrapped;
  const rawMatrix =
    inner.frequencies ?? inner.frequencies_thz ?? inner.bands ?? unwrapped.frequencies;
  if (!Array.isArray(rawMatrix) || rawMatrix.length === 0) return null;

  const matrixRows = rawMatrix
    .filter((row) => Array.isArray(row))
    .map((row) => toNullableNumberArray(row));
  if (matrixRows.length === 0) return null;

  const explicitX = toNumberArray(
    inner.x ?? inner.distance ?? inner.distances ?? unwrapped.x ?? unwrapped.distance,
  );
  const inferredQCount = explicitX.length > 0 ? explicitX.length : matrixRows[0].length;
  const branchMajor = transposeIfQPointMajor(matrixRows, inferredQCount);
  const qCount = explicitX.length > 0 ? explicitX.length : (branchMajor[0]?.length ?? 0);
  if (qCount === 0) return null;

  const qDistances =
    explicitX.length === qCount ? explicitX : Array.from({ length: qCount }, (_, i) => i);

  const branches: PhononBranchSeries[] = branchMajor.map((values, idx) => ({
    id: `branch-${idx}`,
    values: values.slice(0, qCount),
  }));

  const ticks: HighSymmetryTick[] = [];
  const kpath = isPlainRecord(unwrapped.kpath)
    ? unwrapped.kpath
    : isPlainRecord(inner.kpath)
      ? inner.kpath
      : null;

  if (kpath && Array.isArray(kpath.ticks)) {
    for (const tick of kpath.ticks) {
      if (!isPlainRecord(tick)) continue;
      const pos = toFiniteNumber(tick.position ?? tick.x ?? tick.distance);
      const label = typeof tick.label === 'string' ? formatSymmetrySymbol(tick.label) : '';
      if (pos !== null && label) {
        ticks.push({ position: pos, label });
      }
    }
  } else if (kpath && Array.isArray(kpath.positions) && Array.isArray(kpath.labels)) {
    const positions = toNumberArray(kpath.positions);
    kpath.labels.forEach((rawLabel, i) => {
      if (typeof rawLabel === 'string' && positions[i] !== undefined) {
        ticks.push({ position: positions[i], label: formatSymmetrySymbol(rawLabel) });
      }
    });
  }

  const unit =
    options.unit ??
    detectPhononUnit(
      unwrapped.frequency_unit ??
        (isPlainRecord(unwrapped.metadata) ? unwrapped.metadata.frequency_unit : undefined),
      'THz',
    );

  return {
    qDistances,
    branches,
    highSymmetryTicks: ticks.length > 0 ? ticks : undefined,
    unit,
  };
}

/**
 * Adapts raw `ml2ddb-cloud` / `phonopy` phonon DOS and PDOS payloads into canonical `PhononDosData`.
 */
export function adaptPhononDos(
  raw: unknown,
  options: AdaptPhononOptions = {},
): PhononDosData | null {
  const unwrapped = unwrapDatasetPayload(raw);
  if (!isPlainRecord(unwrapped)) return null;

  const inner = isPlainRecord(unwrapped.data) ? unwrapped.data : unwrapped;
  const frequencies = toNumberArray(
    inner.frequencies ?? inner.frequency_thz ?? inner.frequency ?? unwrapped.frequencies,
  );
  if (frequencies.length === 0) return null;

  const series: PhononDosSeries[] = [];
  const total = toNullableNumberArray(inner.total_dos ?? inner.total ?? inner.dos).slice(
    0,
    frequencies.length,
  );
  if (total.length === frequencies.length) {
    series.push({ id: 'total', label: 'Total DOS', values: total, isTotal: true });
  }

  const pdos = inner.pdos ?? inner.projected_dos ?? unwrapped.pdos;
  if (isPlainRecord(pdos)) {
    for (const [key, val] of Object.entries(pdos)) {
      const vals = toNullableNumberArray(val).slice(0, frequencies.length);
      if (vals.length === frequencies.length) {
        series.push({ id: key, label: key, values: vals, isTotal: false });
      }
    }
  }

  if (series.length === 0) return null;

  const unit =
    options.unit ??
    detectPhononUnit(
      unwrapped.frequency_unit ?? inner.frequency_unit,
      inner.frequency_thz ? 'THz' : 'THz',
    );

  return {
    frequencies,
    series,
    unit,
  };
}
