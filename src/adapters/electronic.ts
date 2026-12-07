import type {
  BandEdgeMarker,
  BandSeries,
  BandStructureData,
  DensityOfStatesData,
  DosSeries,
  HighSymmetryTick,
} from '../schemas/electronic';
import {
  formatSymmetrySymbol,
  isPlainRecord,
  toFiniteNumber,
  toNullableNumberArray,
  toNumberArray,
  unwrapDatasetPayload,
  type UnknownRecord,
} from './utils';

export interface AdaptBandStructureOptions {
  fermiEnergy?: number | null;
  spinPolarized?: boolean;
  socSplit?: boolean;
  bandGap?: number | null;
  energyWindow?: readonly [number, number];
}

export interface AdaptDensityOfStatesOptions {
  fermiEnergy?: number | null;
  spinPolarized?: boolean;
}

function extractMatrixRows(value: unknown): Array<Array<number | null>> {
  if (!Array.isArray(value)) return [];
  return value.filter((row) => Array.isArray(row)).map((row) => toNullableNumberArray(row));
}

function resolveBandTicksAndBreaks(
  payload: UnknownRecord,
  kDistances: readonly number[],
): { ticks: HighSymmetryTick[]; breakIndices: number[] } {
  const ticks: HighSymmetryTick[] = [];
  const breakIndices: number[] = [];
  const n = kDistances.length;
  if (n === 0) return { ticks, breakIndices };

  const span = Math.max(Math.abs(kDistances[n - 1] - kDistances[0]), 1e-9);
  const seamTol = Math.max(span * 0.02, 1e-9);

  if (Array.isArray(payload.branches)) {
    const rawEntries: Array<{ idx: number; label: string }> = [];
    for (const branch of payload.branches) {
      if (!isPlainRecord(branch)) continue;
      const name = typeof branch.name === 'string' ? branch.name : '';
      const start = toFiniteNumber(branch.start_index);
      const end = toFiniteNumber(branch.end_index);
      const parts = name.split('-').map((s) => formatSymmetrySymbol(s));
      if (start !== null && start >= 0 && start < n && parts[0]) {
        rawEntries.push({ idx: Math.round(start), label: parts[0] });
      }
      if (end !== null && end >= 0 && end < n && parts[parts.length - 1]) {
        rawEntries.push({ idx: Math.round(end), label: parts[parts.length - 1] });
      }
    }
    mergeTicksWithSeams(rawEntries, kDistances, seamTol, ticks, breakIndices);
    if (ticks.length > 0) return { ticks, breakIndices };
  }

  if (Array.isArray(payload.kpoints) && isPlainRecord(payload.labels_dict)) {
    const labelCoords = Object.entries(payload.labels_dict)
      .map(([label, coord]) => ({
        label: formatSymmetrySymbol(label),
        coord: toNumberArray(coord),
      }))
      .filter((entry) => entry.coord.length >= 3);

    const rawEntries: Array<{ idx: number; label: string }> = [];
    payload.kpoints.forEach((kp, idx) => {
      const vec = toNumberArray(kp);
      if (vec.length < 3 || idx >= n) return;
      for (const entry of labelCoords) {
        const dist = Math.hypot(
          vec[0] - entry.coord[0],
          vec[1] - entry.coord[1],
          vec[2] - entry.coord[2],
        );
        if (dist < 1e-4) {
          rawEntries.push({ idx, label: entry.label });
          break;
        }
      }
    });
    mergeTicksWithSeams(rawEntries, kDistances, seamTol, ticks, breakIndices);
    if (ticks.length > 0) return { ticks, breakIndices };
  }

  if (Array.isArray(payload.labels)) {
    const rawEntries: Array<{ idx: number; label: string }> = [];
    payload.labels.forEach((label, idx) => {
      if (typeof label === 'string' && label.trim() && idx < n) {
        rawEntries.push({ idx, label: formatSymmetrySymbol(label) });
      }
    });
    mergeTicksWithSeams(rawEntries, kDistances, seamTol, ticks, breakIndices);
  }

  return { ticks, breakIndices };
}

function mergeTicksWithSeams(
  entries: ReadonlyArray<{ idx: number; label: string }>,
  kDistances: readonly number[],
  seamTol: number,
  ticksOut: HighSymmetryTick[],
  breaksOut: number[],
): void {
  const sorted = [...entries].sort((a, b) => a.idx - b.idx);
  for (const entry of sorted) {
    const pos = kDistances[entry.idx];
    const prev = ticksOut[ticksOut.length - 1];
    if (prev && Math.abs(pos - prev.position) <= seamTol) {
      if (!prev.label.split('|').includes(entry.label)) {
        prev.label = `${prev.label}|${entry.label}`;
        breaksOut.push(entry.idx);
      }
    } else {
      ticksOut.push({ position: pos, label: entry.label });
    }
  }
}

function detectBandEdgeMarkers(
  kDistances: readonly number[],
  series: readonly BandSeries[],
): BandEdgeMarker[] {
  let maxValence = Number.NEGATIVE_INFINITY;
  let minConduction = Number.POSITIVE_INFINITY;
  const vbmCandidates: Array<{ x: number; y: number }> = [];
  const cbmCandidates: Array<{ x: number; y: number }> = [];

  for (const s of series) {
    const len = Math.min(kDistances.length, s.values.length);
    for (let i = 0; i < len; i += 1) {
      const y = s.values[i];
      if (y === null || !Number.isFinite(y)) continue;
      if (y <= 1e-4) {
        if (y > maxValence + 1e-3) {
          maxValence = y;
          vbmCandidates.length = 0;
          vbmCandidates.push({ x: kDistances[i], y });
        } else if (Math.abs(y - maxValence) <= 1e-3) {
          vbmCandidates.push({ x: kDistances[i], y });
        }
      }
      if (y >= -1e-4) {
        if (y < minConduction - 1e-3) {
          minConduction = y;
          cbmCandidates.length = 0;
          cbmCandidates.push({ x: kDistances[i], y });
        } else if (Math.abs(y - minConduction) <= 1e-3) {
          cbmCandidates.push({ x: kDistances[i], y });
        }
      }
    }
  }

  // Skip markers for metallic systems where gap <= 0.02 eV
  if (
    !Number.isFinite(maxValence) ||
    !Number.isFinite(minConduction) ||
    minConduction - maxValence < 0.02
  ) {
    return [];
  }

  const dedupe = (list: Array<{ x: number; y: number }>, kind: 'vbm' | 'cbm'): BandEdgeMarker[] => {
    const result: BandEdgeMarker[] = [];
    for (const pt of list) {
      if (!result.some((existing) => Math.abs(existing.x - pt.x) < 1e-3)) {
        result.push({ x: pt.x, y: pt.y, kind, label: kind.toUpperCase() });
      }
      if (result.length >= 6) break;
    }
    return result;
  };

  return [...dedupe(vbmCandidates, 'vbm'), ...dedupe(cbmCandidates, 'cbm')];
}

/**
 * Adapts raw `ml2ddb-cloud` / `pymatgen` / C2DB band structure payloads into canonical `BandStructureData`.
 */
export function adaptBandStructure(
  raw: unknown,
  options: AdaptBandStructureOptions = {},
): BandStructureData | null {
  const payload = unwrapDatasetPayload(raw);
  if (!isPlainRecord(payload)) return null;

  const fermi =
    toFiniteNumber(payload.efermi) ??
    toFiniteNumber(payload.fermi_energy) ??
    options.fermiEnergy ??
    0;
  const energyWindow = options.energyWindow ?? [-6, 10];
  const socSplit = options.socSplit ?? false;

  const rawBands: Array<{ spin: 'up' | 'down' | null; values: Array<number | null> }> = [];
  let hasSpinDown = false;

  if (Array.isArray(payload.bands)) {
    for (const row of extractMatrixRows(payload.bands)) {
      rawBands.push({ spin: null, values: row });
    }
  } else if (isPlainRecord(payload.bands)) {
    const upRows = extractMatrixRows(payload.bands['1'] ?? payload.bands.up);
    const downRows = extractMatrixRows(payload.bands['-1'] ?? payload.bands.down);
    for (const row of upRows) {
      rawBands.push({ spin: downRows.length > 0 ? 'up' : null, values: row });
    }
    if (options.spinPolarized !== false) {
      for (const row of downRows) {
        hasSpinDown = true;
        rawBands.push({ spin: 'down', values: row });
      }
    }
  }

  if (rawBands.length === 0) return null;

  const explicitDist = toNumberArray(payload.distances ?? payload.x);
  const kCount = explicitDist.length > 0 ? explicitDist.length : rawBands[0].values.length;
  if (kCount === 0) return null;
  const kDistances =
    explicitDist.length === kCount ? explicitDist : Array.from({ length: kCount }, (_, idx) => idx);

  const shiftedSeries: BandSeries[] = rawBands.map((band, idx) => {
    const values = band.values
      .slice(0, kCount)
      .map((v) => (v === null ? null : Number((v - fermi).toFixed(5))));
    return {
      id: `band-${idx}`,
      values,
      spin: band.spin,
      socGroup: socSplit ? (idx % 2 === 0 ? 'bandA' : 'bandB') : null,
    };
  });

  const inWindow = shiftedSeries.filter((s) =>
    s.values.some((v) => v !== null && v >= energyWindow[0] - 0.5 && v <= energyWindow[1] + 0.5),
  );
  const series = inWindow.length > 0 ? inWindow : shiftedSeries;

  const { ticks, breakIndices } = resolveBandTicksAndBreaks(payload, kDistances);
  const markers = detectBandEdgeMarkers(kDistances, series);

  return {
    kDistances,
    series,
    highSymmetryTicks: ticks.length > 0 ? ticks : undefined,
    breakIndices: breakIndices.length > 0 ? breakIndices : undefined,
    markers: markers.length > 0 ? markers : undefined,
    fermiEnergy: 0,
    bandGap: options.bandGap,
    spinPolarized: options.spinPolarized ?? (hasSpinDown || Boolean(payload.is_spin_polarized)),
    socSplit,
    energyUnit: 'eV',
  };
}

/**
 * Adapts raw `ml2ddb-cloud` nested `t.total` / `pymatgen` / flat DOS payloads into canonical `DensityOfStatesData`.
 */
export function adaptDensityOfStates(
  raw: unknown,
  options: AdaptDensityOfStatesOptions = {},
): DensityOfStatesData | null {
  const payload = unwrapDatasetPayload(raw);
  if (!isPlainRecord(payload)) return null;

  const fermi =
    toFiniteNumber(payload.efermi) ??
    toFiniteNumber(payload.fermi_energy) ??
    options.fermiEnergy ??
    0;
  const allowSpinDown = options.spinPolarized !== false;

  // Format 1: pymatgen / ml2ddb-cloud nested `{ t: { total: { energies, densities } }, element: ... }`
  const totalBlock =
    isPlainRecord(payload.t) && isPlainRecord(payload.t.total) ? payload.t.total : null;

  const rawEnergies = toNumberArray(
    totalBlock?.energies ??
      totalBlock?.energy ??
      payload.energies ??
      payload.energy ??
      (isPlainRecord(payload.series) ? (payload.series.energy ?? payload.series.energies) : null),
  );
  if (rawEnergies.length === 0) return null;

  const energies = rawEnergies.map((e) => Number((e - fermi).toFixed(5)));
  const series: DosSeries[] = [];
  let hasSpin = false;

  const pushDensityDict = (
    idBase: string,
    labelBase: string,
    densities: unknown,
    isTotal: boolean,
  ) => {
    if (Array.isArray(densities) || (isPlainRecord(densities) && Array.isArray(densities.array))) {
      const vals = toNullableNumberArray(densities).slice(0, energies.length);
      if (vals.length === energies.length) {
        series.push({ id: idBase, label: labelBase, values: vals, isTotal });
      }
      return;
    }
    if (!isPlainRecord(densities)) return;

    const up = toNullableNumberArray(densities['1'] ?? densities.up).slice(0, energies.length);
    const down = toNullableNumberArray(densities['-1'] ?? densities.down).slice(0, energies.length);
    if (up.length === energies.length && down.length === energies.length && allowSpinDown) {
      hasSpin = true;
      series.push({
        id: `${idBase}_up`,
        label: `${labelBase} ↑`,
        values: up,
        spin: 'up',
        isTotal,
      });
      series.push({
        id: `${idBase}_down`,
        label: `${labelBase} ↓`,
        values: down.map((v) => (v === null ? null : -Math.abs(v))),
        spin: 'down',
        isTotal,
      });
    } else if (up.length === energies.length) {
      series.push({ id: idBase, label: labelBase, values: up, isTotal });
    }
  };

  if (totalBlock) {
    pushDensityDict('total', 'Total DOS', totalBlock.densities ?? totalBlock.density, true);
    if (isPlainRecord(payload.element)) {
      for (const [el, elBlock] of Object.entries(payload.element)) {
        if (!isPlainRecord(elBlock)) continue;
        pushDensityDict(el, el, elBlock.densities ?? elBlock.density, false);
      }
    }
  } else {
    const flatSource = isPlainRecord(payload.series) ? payload.series : payload;
    pushDensityDict(
      'total',
      'Total DOS',
      flatSource.densities ?? flatSource.total ?? flatSource.dos ?? flatSource.density,
      true,
    );
    const projected = flatSource.element_projected ?? payload.pdos;
    if (isPlainRecord(projected)) {
      for (const [key, val] of Object.entries(projected)) {
        pushDensityDict(key, key, val, false);
      }
    }
  }

  if (series.length === 0) return null;

  return {
    energies,
    series,
    fermiEnergy: 0,
    spinPolarized: options.spinPolarized ?? hasSpin,
    energyUnit: 'eV',
  };
}
