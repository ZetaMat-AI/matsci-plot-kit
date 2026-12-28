import type { HighSymmetryTick } from '../schemas/electronic';
import type {
  PhononBranchSeries,
  PhononDispersionData,
  PhononDosData,
  PhononDosSeries,
  PhononFrequencyUnit,
} from '../schemas/phonon';
import {
  computeReciprocalDistance,
  extractReciprocalLatticeMatrix,
  formatSymmetrySymbol,
  isPlainRecord,
  maxCoordDiff,
  maxPeriodicCoordDiff,
  mergeSymmetryTicks,
  parseFractionalCoords,
  toFiniteNumber,
  toNullableNumberArray,
  toNumberArray,
  unwrapDatasetPayload,
  type UnknownRecord,
} from './utils';

export interface AdaptPhononOptions {
  unit?: PhononFrequencyUnit;
  /** Optional separate projected DOS (`PHONON_PDOS`) payload to merge with total phonon DOS (`PHONON_DOS`). */
  projectedDos?: unknown;
}

const PHONON_DOS_METADATA_KEYS = new Set([
  'energy',
  'energy_grid',
  'frequency',
  'frequencies',
  'frequency_thz',
  'omega',
  'units',
  'unit',
  'frequency_unit',
  'frequency_units',
  'metadata',
  'labels',
  'elements',
]);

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
  pointCount: number | null,
): Array<Array<number | null>> {
  if (matrix.length === 0) return [];
  const firstRowLen = matrix[0].length;
  if (firstRowLen === 0) return [];
  const shouldTranspose =
    pointCount !== null
      ? matrix.length === pointCount && firstRowLen !== pointCount
      : matrix.length > 3 && firstRowLen <= 3;
  if (shouldTranspose) {
    return Array.from({ length: firstRowLen }, (_, b) => matrix.map((row) => row[b] ?? null));
  }
  return matrix;
}

function computePhononFrequencySpan(
  rows: ReadonlyArray<ReadonlyArray<number | null>>,
  lineLength: number,
): number {
  let minimum = Number.POSITIVE_INFINITY;
  let maximum = Number.NEGATIVE_INFINITY;
  for (const line of rows) {
    for (let index = 0; index < lineLength; index += 1) {
      const value = line[index];
      if (value === null || !Number.isFinite(value)) continue;
      if (value < minimum) minimum = value;
      if (value > maximum) maximum = value;
    }
  }
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum)) return 1;
  return Math.max(maximum - minimum, 1e-6);
}

function collectPhononSegmentBoundaries(
  unwrapped: UnknownRecord,
  inner: UnknownRecord,
  lineLength: number,
): Set<number> {
  const boundaries = new Set<number>();
  const metadata = isPlainRecord(unwrapped.metadata)
    ? unwrapped.metadata
    : isPlainRecord(inner.metadata)
      ? inner.metadata
      : null;
  const metadataCounts = metadata ? toNumberArray(metadata.segment_nqpoint) : [];
  const kpath = isPlainRecord(unwrapped.kpath)
    ? unwrapped.kpath
    : isPlainRecord(inner.kpath)
      ? inner.kpath
      : null;
  const kpathSegments = kpath && Array.isArray(kpath.segments) ? kpath.segments : [];
  const segmentCounts =
    metadataCounts.length > 0
      ? metadataCounts
      : kpathSegments
          .map((segment) => (Array.isArray(segment) ? toFiniteNumber(segment[2]) : null))
          .filter(
            (count): count is number => count !== null && Number.isInteger(count) && count > 0,
          );

  let offset = 0;
  for (let index = 0; index < segmentCounts.length - 1; index += 1) {
    const count = segmentCounts[index];
    if (!Number.isInteger(count) || count <= 0) break;
    offset += count;
    if (offset > 0 && offset < lineLength) {
      boundaries.add(offset - 1);
    }
  }
  return boundaries;
}

function extractPhononTicks(
  unwrapped: UnknownRecord,
  inner: UnknownRecord,
  hasExplicitX: boolean,
  originalToKeptIndex: readonly number[],
  qDistances: readonly number[],
  lineLength: number,
): HighSymmetryTick[] {
  const kpath = isPlainRecord(unwrapped.kpath)
    ? unwrapped.kpath
    : isPlainRecord(inner.kpath)
      ? inner.kpath
      : null;

  if (kpath && hasExplicitX) {
    if (Array.isArray(kpath.tick_positions) && Array.isArray(kpath.tick_labels)) {
      const positions = kpath.tick_positions;
      const labels = kpath.tick_labels;
      const ticks: HighSymmetryTick[] = [];
      for (let i = 0; i < positions.length; i += 1) {
        const pos = toFiniteNumber(positions[i]);
        const label = typeof labels[i] === 'string' ? formatSymmetrySymbol(labels[i]) : '';
        if (pos !== null && label) ticks.push({ position: pos, label });
      }
      if (ticks.length > 0) return mergeSymmetryTicks(ticks);
    }

    if (Array.isArray(kpath.ticks)) {
      const ticks: HighSymmetryTick[] = [];
      for (const tick of kpath.ticks) {
        if (!isPlainRecord(tick)) continue;
        const pos = toFiniteNumber(tick.position ?? tick.x ?? tick.distance);
        const label = typeof tick.label === 'string' ? formatSymmetrySymbol(tick.label) : '';
        if (pos !== null && label) ticks.push({ position: pos, label });
      }
      if (ticks.length > 0) return mergeSymmetryTicks(ticks);
    }

    if (Array.isArray(kpath.positions) && Array.isArray(kpath.labels)) {
      const positions = toNumberArray(kpath.positions);
      const ticks: HighSymmetryTick[] = [];
      kpath.labels.forEach((rawLabel, i) => {
        const label = typeof rawLabel === 'string' ? formatSymmetrySymbol(rawLabel) : '';
        if (label && positions[i] !== undefined) {
          ticks.push({ position: positions[i], label });
        }
      });
      if (ticks.length > 0) return mergeSymmetryTicks(ticks);
    }
  }

  if (kpath && Array.isArray(kpath.segments) && kpath.segments.length > 0) {
    const ticks: HighSymmetryTick[] = [];
    let offset = 0;
    for (const segment of kpath.segments) {
      if (!Array.isArray(segment) || segment.length < 3) continue;
      const startLabel = typeof segment[0] === 'string' ? formatSymmetrySymbol(segment[0]) : '';
      const endLabel = typeof segment[1] === 'string' ? formatSymmetrySymbol(segment[1]) : '';
      const count = toFiniteNumber(segment[2]);
      if (count === null || !Number.isInteger(count) || count <= 0) continue;
      const startIndex = offset;
      const endIndex = Math.min(offset + count - 1, lineLength - 1);
      if (startIndex < lineLength && startLabel) {
        ticks.push({ position: qDistances[originalToKeptIndex[startIndex]], label: startLabel });
      }
      if (endIndex >= startIndex && endIndex < lineLength && endLabel) {
        ticks.push({ position: qDistances[originalToKeptIndex[endIndex]], label: endLabel });
      }
      offset += count;
    }
    if (ticks.length > 0) return mergeSymmetryTicks(ticks);
  }

  const rawBranches = inner.branches ?? unwrapped.branches;
  if (Array.isArray(rawBranches) && rawBranches.length > 0) {
    const ticks: HighSymmetryTick[] = [];
    for (const branch of rawBranches) {
      if (!isPlainRecord(branch)) continue;
      const name = typeof branch.name === 'string' ? branch.name : '';
      const parts = name
        .split('-')
        .map((part) => formatSymmetrySymbol(part))
        .filter(Boolean);
      const start = toFiniteNumber(branch.start_index);
      const end = toFiniteNumber(branch.end_index);
      if (
        start !== null &&
        Number.isInteger(start) &&
        start >= 0 &&
        start < lineLength &&
        parts[0]
      ) {
        ticks.push({ position: qDistances[originalToKeptIndex[start]], label: parts[0] });
      }
      if (
        end !== null &&
        Number.isInteger(end) &&
        end >= 0 &&
        end < lineLength &&
        parts[parts.length - 1]
      ) {
        ticks.push({
          position: qDistances[originalToKeptIndex[end]],
          label: parts[parts.length - 1],
        });
      }
    }
    if (ticks.length > 0) return mergeSymmetryTicks(ticks);
  }

  const rawLabels = inner.labels ?? unwrapped.labels;
  if (Array.isArray(rawLabels) && rawLabels.length >= 2 && qDistances.length >= 2) {
    const lastIndex = qDistances.length - 1;
    const ticks = rawLabels.flatMap((rawLabel, idx) => {
      if (typeof rawLabel !== 'string' || !rawLabel.trim()) return [];
      const label = formatSymmetrySymbol(rawLabel);
      if (!label) return [];
      const posIndex = Math.round((idx / (rawLabels.length - 1)) * lastIndex);
      return [{ position: qDistances[posIndex], label }];
    });
    if (ticks.length > 0) return mergeSymmetryTicks(ticks);
  }

  return [];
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

  const phononContainer = isPlainRecord(unwrapped.phonon_data) ? unwrapped.phonon_data : unwrapped;
  const inner = isPlainRecord(phononContainer.dispersion)
    ? phononContainer.dispersion
    : isPlainRecord(phononContainer.data)
      ? phononContainer.data
      : phononContainer;
  const rawMatrix =
    inner.frequencies ??
    inner.frequencies_thz ??
    inner.bands ??
    phononContainer.frequencies ??
    unwrapped.frequencies;
  if (!Array.isArray(rawMatrix) || rawMatrix.length === 0) return null;

  const matrixRows = rawMatrix
    .filter((row) => Array.isArray(row))
    .map((row) => toNullableNumberArray(row));
  if (matrixRows.length === 0) return null;

  const explicitX = toNumberArray(
    inner.distances ??
      inner.distance ??
      inner.x ??
      unwrapped.distances ??
      unwrapped.distance ??
      unwrapped.x,
  );
  const rawQpoints =
    inner.qpoints ??
    inner.qpoints_frac ??
    unwrapped.qpoints ??
    unwrapped.qpoints_frac ??
    inner.kpoints ??
    unwrapped.kpoints;
  const rawQpointCount = Array.isArray(rawQpoints) && rawQpoints.length > 0 ? rawQpoints.length : 0;
  const inferredQCount =
    explicitX.length > 0 ? explicitX.length : rawQpointCount > 0 ? rawQpointCount : null;

  const branchMajor = transposeIfQPointMajor(matrixRows, inferredQCount);
  let lineLength = Number.POSITIVE_INFINITY;
  for (const row of branchMajor) {
    if (row.length < lineLength) lineLength = row.length;
  }
  if (!Number.isFinite(lineLength) || lineLength === 0) return null;

  const hasExplicitX = explicitX.length >= lineLength;
  const qpointCoords = parseFractionalCoords(rawQpoints, lineLength);
  const reciprocalMatrix = hasExplicitX
    ? null
    : (extractReciprocalLatticeMatrix(inner) ?? extractReciprocalLatticeMatrix(unwrapped));
  const segmentBoundaries = collectPhononSegmentBoundaries(unwrapped, inner, lineLength);
  const frequencyTolerance = Math.max(
    computePhononFrequencySpan(branchMajor, lineLength) * 1e-3,
    1e-5,
  );

  const keptIndices: number[] = [];
  const qDistances: number[] = [];
  const originalToKeptIndex: number[] = Array.from({ length: lineLength }, () => 0);
  const breakIndices: number[] = [];

  for (let index = 0; index < lineLength; index += 1) {
    if (index === 0) {
      const startX = hasExplicitX ? explicitX[0] : 0;
      keptIndices.push(0);
      qDistances.push(startX);
      originalToKeptIndex[0] = 0;
      continue;
    }

    const previousRaw = index - 1;
    const previousKept = keptIndices.length - 1;
    const rawStepX = hasExplicitX ? explicitX[index] - explicitX[previousRaw] : 0;
    const sameExplicitX = hasExplicitX && Math.abs(rawStepX) <= 1e-6;
    const prevQ = qpointCoords?.[previousRaw] ?? null;
    const currQ = qpointCoords?.[index] ?? null;
    const hasBothQ = Boolean(prevQ && currQ);
    const isSegmentBoundary = segmentBoundaries.has(previousRaw);
    const sameQpoint = Boolean(
      prevQ &&
      currQ &&
      (maxCoordDiff(prevQ, currQ) < 1e-5 ||
        ((sameExplicitX || isSegmentBoundary) && maxPeriodicCoordDiff(prevQ, currQ) < 1e-5)),
    );
    const hasContinuousFrequencies = branchMajor.every((line) => {
      const prev = line[previousRaw];
      const curr = line[index];
      if (prev === null || curr === null) return prev === curr;
      return Math.abs(curr - prev) <= frequencyTolerance;
    });

    // Identical q-point with continuous frequencies (e.g. M/M, K/K): merge into ONE point.
    const isDuplicatePoint = hasBothQ
      ? sameQpoint && hasContinuousFrequencies
      : sameExplicitX && hasContinuousFrequencies;
    if (isDuplicatePoint) {
      originalToKeptIndex[index] = previousKept;
      continue;
    }

    // Discontinuous q-path seam (X|Y) or polar NAC/LO-TO splitting at Γ: keep both at same qDistance & split trace.
    const isDiscontinuousSeam =
      sameExplicitX || sameQpoint || (isSegmentBoundary && hasBothQ && !sameQpoint);
    if (isDiscontinuousSeam) {
      const seamKeptIndex = keptIndices.length;
      breakIndices.push(seamKeptIndex);
      keptIndices.push(index);
      qDistances.push(qDistances[previousKept]);
      originalToKeptIndex[index] = seamKeptIndex;
      continue;
    }

    const deltaX = hasExplicitX
      ? rawStepX
      : reciprocalMatrix && prevQ && currQ
        ? computeReciprocalDistance(prevQ, currQ, reciprocalMatrix)
        : 1;
    keptIndices.push(index);
    qDistances.push(qDistances[previousKept] + deltaX);
    originalToKeptIndex[index] = keptIndices.length - 1;
  }

  const branches: PhononBranchSeries[] = branchMajor.map((values, idx) => ({
    id: `branch-${idx}`,
    values: keptIndices.map((originalIndex) => values[originalIndex] ?? null),
  }));

  const ticks = extractPhononTicks(
    unwrapped,
    inner,
    hasExplicitX,
    originalToKeptIndex,
    qDistances,
    lineLength,
  );

  const unit =
    options.unit ??
    detectPhononUnit(
      unwrapped.frequency_unit ??
        unwrapped.frequency_units ??
        unwrapped.unit ??
        unwrapped.units ??
        inner.frequency_unit ??
        inner.frequency_units ??
        inner.unit ??
        inner.units ??
        (isPlainRecord(unwrapped.metadata)
          ? (unwrapped.metadata.frequency_unit ?? unwrapped.metadata.unit)
          : undefined) ??
        (isPlainRecord(inner.metadata)
          ? (inner.metadata.frequency_unit ?? inner.metadata.unit)
          : undefined),
      'THz',
    );

  return {
    qDistances,
    branches,
    highSymmetryTicks: ticks.length > 0 ? ticks : undefined,
    breakIndices: breakIndices.length > 0 ? breakIndices : undefined,
    unit,
  };
}

function extractPhononDosValues(value: unknown, expectedLength: number): Array<number | null> {
  if (Array.isArray(value) || (isPlainRecord(value) && Array.isArray(value.array))) {
    return toNullableNumberArray(value).slice(0, expectedLength);
  }
  if (!isPlainRecord(value)) return [];
  for (const key of ['total', 'dos', 'density', 'values']) {
    const direct = extractPhononDosValues(value[key], expectedLength);
    if (direct.length === expectedLength) return direct;
  }
  const components = Object.entries(value)
    .filter(([key]) => !PHONON_DOS_METADATA_KEYS.has(key.toLowerCase()))
    .map(([, child]) => extractPhononDosValues(child, expectedLength))
    .filter((series) => series.length === expectedLength);
  if (components.length === 0) return [];
  return Array.from({ length: expectedLength }, (_, idx) => {
    let sum = 0;
    let hasValue = false;
    for (const component of components) {
      const val = component[idx];
      if (val !== null && Number.isFinite(val)) {
        sum += val;
        hasValue = true;
      }
    }
    return hasValue ? sum : null;
  });
}

/**
 * Adapts raw `ml2ddb-cloud` / `phonopy` phonon DOS and PDOS payloads into canonical `PhononDosData`.
 */
export function adaptPhononDos(
  raw: unknown,
  options: AdaptPhononOptions = {},
): PhononDosData | null {
  const unwrapped = unwrapDatasetPayload(raw);
  const pdosUnwrapped = options.projectedDos ? unwrapDatasetPayload(options.projectedDos) : null;
  if (!isPlainRecord(unwrapped) && !isPlainRecord(pdosUnwrapped)) return null;

  const primary = isPlainRecord(unwrapped) ? unwrapped : (pdosUnwrapped as UnknownRecord);
  const inner = isPlainRecord(primary.data) ? primary.data : primary;
  const pdosContainer = isPlainRecord(pdosUnwrapped)
    ? isPlainRecord(pdosUnwrapped.data)
      ? pdosUnwrapped.data
      : pdosUnwrapped
    : null;

  const frequencies = toNumberArray(
    inner.energy_grid ??
      inner.frequencies ??
      inner.frequency_thz ??
      inner.frequency ??
      inner.omega ??
      primary.energy_grid ??
      primary.frequencies ??
      primary.omega ??
      pdosContainer?.energy_grid ??
      pdosContainer?.frequencies ??
      pdosContainer?.frequency_thz ??
      pdosContainer?.frequency ??
      pdosContainer?.omega,
  );
  if (frequencies.length === 0) return null;

  const series: PhononDosSeries[] = [];
  const total = extractPhononDosValues(
    inner.total_dos ?? inner.total ?? inner.dos ?? inner.density ?? primary.total_dos,
    frequencies.length,
  );
  if (total.length === frequencies.length) {
    series.push({ id: 'total', values: total, isTotal: true });
  }

  const seenIds = new Set(series.map((s) => s.id));
  const collectPdosFrom = (source: UnknownRecord | null) => {
    if (!source) return;
    const explicitPdos =
      source.pdos ?? source.projected_dos ?? source.atom_projected_dos ?? source.element_dos;
    const target = isPlainRecord(explicitPdos) ? explicitPdos : source;
    const excludeKeys = new Set([
      ...PHONON_DOS_METADATA_KEYS,
      'total',
      'total_dos',
      'dos',
      'density',
      'data',
      'kpath',
      'pdos',
      'projected_dos',
      'atom_projected_dos',
      'element_dos',
    ]);
    for (const [key, val] of Object.entries(target)) {
      if (excludeKeys.has(key.toLowerCase()) || seenIds.has(key)) continue;
      const vals = extractPhononDosValues(val, frequencies.length);
      if (vals.length === frequencies.length) {
        seenIds.add(key);
        series.push({ id: key, label: key, values: vals, isTotal: false });
      }
    }
  };

  collectPdosFrom(inner);
  if (primary !== inner) collectPdosFrom(primary);
  if (pdosContainer) collectPdosFrom(pdosContainer);

  if (series.length === 0) return null;

  const unit =
    options.unit ??
    detectPhononUnit(
      primary.frequency_unit ??
        primary.frequency_units ??
        primary.unit ??
        primary.units ??
        inner.frequency_unit ??
        inner.frequency_units ??
        inner.unit ??
        inner.units ??
        (isPlainRecord(primary.metadata)
          ? (primary.metadata.frequency_unit ?? primary.metadata.unit)
          : undefined) ??
        (isPlainRecord(inner.metadata)
          ? (inner.metadata.frequency_unit ?? inner.metadata.unit)
          : undefined) ??
        pdosContainer?.frequency_unit ??
        pdosContainer?.unit,
      'THz',
    );

  return {
    frequencies,
    series,
    unit,
  };
}
