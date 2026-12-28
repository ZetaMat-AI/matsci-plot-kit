import type {
  BandEdgeMarker,
  BandSeries,
  BandStructureData,
  DensityOfStatesData,
  DosSeries,
  HighSymmetryTick,
} from '../schemas/electronic';
import {
  computeReciprocalDistance,
  extractReciprocalLatticeMatrix,
  formatSymmetrySymbol,
  isPlainRecord,
  maxCoordDiff,
  maxPeriodicCoordDiff,
  mergeSymmetryTicks,
  mergeTickLabelText,
  parseFractionalCoords,
  toFiniteNumber,
  toNullableNumberArray,
  toNumberArray,
  unwrapDatasetPayload,
  type UnknownRecord,
  type Vec3,
} from './utils';

export interface AdaptBandStructureOptions {
  fermiEnergy?: number | null;
  spinPolarized?: boolean;
  socSplit?: boolean;
  bandGap?: number | null;
  isMetal?: boolean | null;
  energyWindow?: readonly [number, number];
}

export interface AdaptDensityOfStatesOptions {
  fermiEnergy?: number | null;
  spinPolarized?: boolean;
}

/** Strict fractional coordinate tolerance for identical k-points (preserves dense k-meshes). */
const KPOINT_DUPLICATE_TOLERANCE = 1e-6;
/** Tolerance for matching rounded `labels_dict` coordinates (e.g. 0.3333 vs 1/3). */
const LABEL_MATCH_TOLERANCE = 1e-4;
/** Tolerance for explicit `distances` / `x` coordinate equality. */
const EXPLICIT_X_TOLERANCE = 1e-6;
/** Max allowed mismatch (eV) when projecting out-of-range 3D VBM/CBM onto a 2D k-path via `band_index`. */
const EDGE_OFF_PATH_TOLERANCE = 1e-2;

function extractPayloadBandGap(payload: UnknownRecord): number | null {
  if (isPlainRecord(payload.band_gap)) {
    return (
      toFiniteNumber(payload.band_gap.energy) ??
      toFiniteNumber(payload.band_gap.indirect) ??
      toFiniteNumber(payload.band_gap.direct)
    );
  }
  return toFiniteNumber(payload.band_gap);
}

function hasZeroBandGap(payload: UnknownRecord, options: AdaptBandStructureOptions): boolean {
  if (options.isMetal === true) return true;
  if (
    typeof options.bandGap === 'number' &&
    Number.isFinite(options.bandGap) &&
    options.bandGap === 0
  ) {
    return true;
  }
  if (payload.is_metal === true || payload.is_metallic === true || payload.metallic === true) {
    return true;
  }
  return extractPayloadBandGap(payload) === 0;
}

function collectBranchTopology(
  branches: unknown,
  length: number,
): { seamAfter: Set<number>; twoPointSpans: Set<string> } {
  const seamAfter = new Set<number>();
  const twoPointSpans = new Set<string>();
  if (!Array.isArray(branches)) return { seamAfter, twoPointSpans };

  const validBranches: Array<{ start: number; end: number }> = [];
  for (const branch of branches) {
    if (!isPlainRecord(branch)) continue;
    const start = toFiniteNumber(branch.start_index);
    const end = toFiniteNumber(branch.end_index);
    if (
      start === null ||
      end === null ||
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end < start ||
      end >= length
    ) {
      continue;
    }
    validBranches.push({ start, end });
    if (end === start + 1) {
      twoPointSpans.add(`${start}:${end}`);
    }
  }
  validBranches.sort((first, second) => first.start - second.start);
  for (let index = 1; index < validBranches.length; index += 1) {
    const previous = validBranches[index - 1];
    const current = validBranches[index];
    if (previous.end + 1 === current.start) {
      seamAfter.add(previous.end);
    }
  }
  return { seamAfter, twoPointSpans };
}

/**
 * Dense-mesh safe high-symmetry label matching (`kpoints` + `labels_dict` authoritative over `branches`).
 */
function collectBandTickCandidateMap(
  payload: UnknownRecord,
  kpointCoords: Array<Vec3 | null> | null,
  branchSeamAfter: ReadonlySet<number>,
  length: number,
): Map<number, string> {
  const byIndex = new Map<number, string>();
  const pushLabel = (index: number, label: string) => {
    const existing = byIndex.get(index);
    byIndex.set(index, existing ? mergeTickLabelText(existing, label) : label);
  };

  if (kpointCoords && isPlainRecord(payload.labels_dict)) {
    const targets: Array<{ label: string; coords: Vec3 }> = [];
    for (const [rawKey, rawValue] of Object.entries(payload.labels_dict)) {
      const coords = toNumberArray(rawValue);
      const label = formatSymmetrySymbol(rawKey);
      if (coords.length === 3 && label) {
        targets.push({ label, coords: [coords[0], coords[1], coords[2]] });
      }
    }
    if (targets.length > 0) {
      type PointMatch = { label: string; distance: number; periodic: boolean };
      const matches: Array<PointMatch | null> = Array.from({ length }, () => null);
      for (let index = 0; index < length; index += 1) {
        const coords = kpointCoords[index];
        if (!coords) continue;
        let bestExact: PointMatch | null = null;
        let bestPeriodic: PointMatch | null = null;
        for (const target of targets) {
          const exactDistance = maxCoordDiff(coords, target.coords);
          if (exactDistance < LABEL_MATCH_TOLERANCE) {
            if (!bestExact || exactDistance < bestExact.distance) {
              bestExact = { label: target.label, distance: exactDistance, periodic: false };
            }
            continue;
          }
          const periodicDistance = maxPeriodicCoordDiff(coords, target.coords);
          if (periodicDistance < LABEL_MATCH_TOLERANCE) {
            if (!bestPeriodic || periodicDistance < bestPeriodic.distance) {
              bestPeriodic = { label: target.label, distance: periodicDistance, periodic: true };
            }
          }
        }
        matches[index] = bestExact ?? bestPeriodic;
      }

      let cursor = 0;
      while (cursor < length) {
        const current = matches[cursor];
        if (!current) {
          cursor += 1;
          continue;
        }
        let runEnd = cursor;
        while (runEnd + 1 < length && matches[runEnd + 1]?.label === current.label) {
          runEnd += 1;
        }
        const clusters: Array<{ indices: number[]; minDistance: number; periodic: boolean }> = [];
        for (let idx = cursor; idx <= runEnd; idx += 1) {
          const match = matches[idx]!;
          const prevCluster = clusters[clusters.length - 1];
          const prevIdx = prevCluster ? prevCluster.indices[prevCluster.indices.length - 1] : -1;
          const prevCoords = prevIdx >= 0 ? kpointCoords[prevIdx] : null;
          const currCoords = kpointCoords[idx];
          const sameCluster = Boolean(
            prevCluster &&
            prevCoords &&
            currCoords &&
            (maxCoordDiff(prevCoords, currCoords) < KPOINT_DUPLICATE_TOLERANCE ||
              (branchSeamAfter.has(prevIdx) &&
                maxPeriodicCoordDiff(prevCoords, currCoords) < KPOINT_DUPLICATE_TOLERANCE)),
          );
          if (sameCluster) {
            prevCluster.indices.push(idx);
            if (!match.periodic && prevCluster.periodic) {
              prevCluster.periodic = false;
              prevCluster.minDistance = match.distance;
            } else if (match.periodic === prevCluster.periodic) {
              prevCluster.minDistance = Math.min(prevCluster.minDistance, match.distance);
            }
          } else {
            clusters.push({
              indices: [idx],
              minDistance: match.distance,
              periodic: match.periodic,
            });
          }
        }
        let bestCluster = clusters[0];
        for (let clusterIndex = 1; clusterIndex < clusters.length; clusterIndex += 1) {
          const candidate = clusters[clusterIndex];
          if (
            (bestCluster.periodic && !candidate.periodic) ||
            (bestCluster.periodic === candidate.periodic &&
              candidate.minDistance < bestCluster.minDistance)
          ) {
            bestCluster = candidate;
          }
        }
        for (const idx of bestCluster.indices) {
          pushLabel(idx, current.label);
        }
        cursor = runEnd + 1;
      }
      if (byIndex.size > 0) return byIndex;
    }
  }

  if (Array.isArray(payload.branches) && payload.branches.length > 0) {
    const pushBranchLabel = (index: number, rawLabel: string | undefined) => {
      if (!Number.isInteger(index) || index < 0 || index >= length) return;
      const label = rawLabel ? formatSymmetrySymbol(rawLabel) : '';
      if (!label) return;
      pushLabel(index, label);
    };
    for (const branch of payload.branches) {
      if (!isPlainRecord(branch)) continue;
      const name = typeof branch.name === 'string' ? branch.name : '';
      const parts = name
        .split('-')
        .map((part) => part.trim())
        .filter(Boolean);
      const start = toFiniteNumber(branch.start_index);
      const end = toFiniteNumber(branch.end_index);
      if (start !== null) pushBranchLabel(start, parts[0]);
      if (end !== null) pushBranchLabel(end, parts[parts.length - 1] ?? parts[0]);
    }
    if (byIndex.size > 0) return byIndex;
  }

  if (Array.isArray(payload.labels) && payload.labels.length > 0) {
    if (payload.labels.length === length) {
      payload.labels.forEach((rawLabel, index) => {
        if (typeof rawLabel !== 'string' || !rawLabel.trim()) return;
        const label = formatSymmetrySymbol(rawLabel);
        if (label) pushLabel(index, label);
      });
    } else if (payload.labels.length >= 2 && length >= 2) {
      const compact = payload.labels
        .map((rawLabel) => (typeof rawLabel === 'string' ? formatSymmetrySymbol(rawLabel) : ''))
        .filter(Boolean);
      if (compact.length >= 2) {
        compact.forEach((label, idx) => {
          const mappedIndex = Math.round((idx / (compact.length - 1)) * (length - 1));
          pushLabel(mappedIndex, label);
        });
      }
    }
  }

  return byIndex;
}

/**
 * Fallback continuity check used ONLY when both `kpoints` and `branches` are absent
 * and explicit `distances`/`x` contains duplicate values: focuses on converged near-Fermi bands.
 */
function hasConsistentLowEnergyBands(
  lines: ReadonlyArray<ReadonlyArray<number | null>>,
  firstIndex: number,
  secondIndex: number,
): boolean {
  const nearFermiDiffs: number[] = [];
  const allDiffs: number[] = [];
  for (const line of lines) {
    const first = line[firstIndex];
    const second = line[secondIndex];
    if (first === null || second === null || !Number.isFinite(first) || !Number.isFinite(second)) {
      continue;
    }
    const diff = Math.abs(first - second);
    allDiffs.push(diff);
    if ((first >= -4 && first <= 4) || (second >= -4 && second <= 4)) {
      nearFermiDiffs.push(diff);
    }
  }
  const target = nearFermiDiffs.length > 0 ? nearFermiDiffs : allDiffs;
  if (target.length === 0) return true;
  target.sort((a, b) => a - b);
  return target[Math.floor(target.length / 2)] <= 1e-2;
}

function computeDistanceSpan(distances: readonly number[]): number {
  if (distances.length < 2) return 1;
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const d of distances) {
    if (!Number.isFinite(d)) continue;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return 1;
  return max - min || 1;
}

function resolveBandsFromEdgeIndex(
  bandIndexValue: unknown,
  rawBandsByGroupKey: ReadonlyMap<string, Array<Array<number | null> | null>>,
): Array<Array<number | null>> {
  const result: Array<Array<number | null>> = [];
  const collectFromGroup = (
    group: Array<Array<number | null> | null> | undefined,
    rawIndices: unknown,
  ) => {
    if (!group) return;
    const indices = Array.isArray(rawIndices) ? rawIndices : [rawIndices];
    for (const rawIndex of indices) {
      const bandIndex = toFiniteNumber(rawIndex);
      if (bandIndex === null || !Number.isInteger(bandIndex)) continue;
      const line = group[bandIndex];
      if (line && line.length > 0) result.push(line);
    }
  };

  if (isPlainRecord(bandIndexValue)) {
    const singleGroup =
      rawBandsByGroupKey.size === 1 ? Array.from(rawBandsByGroupKey.values())[0] : undefined;
    for (const [spinKey, rawIndices] of Object.entries(bandIndexValue)) {
      if (rawIndices === null || rawIndices === undefined) continue;
      collectFromGroup(rawBandsByGroupKey.get(spinKey) ?? singleGroup, rawIndices);
    }
    return result;
  }
  if (Array.isArray(bandIndexValue) || typeof bandIndexValue === 'number') {
    const defaultGroup =
      rawBandsByGroupKey.get('default') ?? Array.from(rawBandsByGroupKey.values())[0];
    collectFromGroup(defaultGroup, bandIndexValue);
  }
  return result;
}

/**
 * Extracts DFT-authoritative VBM/CBM markers from `payload.vbm` / `payload.cbm`, including
 * `band_index` fallback for 2D-truncated k-paths with a strict 10 meV off-path guard.
 */
function buildExplicitBandEdgeMarkers(
  payload: UnknownRecord,
  fermiEnergy: number,
  length: number,
  originalToKeptIndex: readonly number[],
  keptIndices: readonly number[],
  kDistances: readonly number[],
  rawBandsByGroupKey: ReadonlyMap<string, Array<Array<number | null> | null>>,
): BandEdgeMarker[] | null {
  const vbmRecord = isPlainRecord(payload.vbm) ? payload.vbm : null;
  const cbmRecord = isPlainRecord(payload.cbm) ? payload.cbm : null;
  if (!vbmRecord || !cbmRecord) return null;

  const rawVbmEnergy = toFiniteNumber(vbmRecord.energy);
  const rawCbmEnergy = toFiniteNumber(cbmRecord.energy);
  if (rawVbmEnergy === null || rawCbmEnergy === null) {
    if (vbmRecord.energy === null && cbmRecord.energy === null) return [];
    return null;
  }

  const vbmEnergy = rawVbmEnergy - fermiEnergy;
  const cbmEnergy = rawCbmEnergy - fermiEnergy;
  if (cbmEnergy - vbmEnergy <= 1e-6) return [];

  const xSpan = computeDistanceSpan(kDistances);
  const xTolerance = Math.max(xSpan * 1e-5, EXPLICIT_X_TOLERANCE);
  const markers: BandEdgeMarker[] = [];

  const pushMarker = (x: number, y: number, kind: 'vbm' | 'cbm') => {
    if (
      markers.some(
        (marker) =>
          marker.kind === kind &&
          Math.abs(marker.x - x) <= xTolerance &&
          Math.abs(marker.y - y) <= 1e-4,
      )
    ) {
      return;
    }
    if (markers.filter((marker) => marker.kind === kind).length < 8) {
      markers.push({ x, y, kind, label: kind.toUpperCase() });
    }
  };

  const resolveEdge = (record: UnknownRecord, edgeEnergy: number, kind: 'vbm' | 'cbm') => {
    const isVbm = kind === 'vbm';
    const rawKIndices = Array.isArray(record.kpoint_index)
      ? record.kpoint_index
      : record.kpoint_index !== undefined
        ? [record.kpoint_index]
        : [];
    let addedDirect = 0;
    for (const rawIndex of rawKIndices) {
      const kIndex = toFiniteNumber(rawIndex);
      if (kIndex === null || !Number.isInteger(kIndex) || kIndex < 0 || kIndex >= length) continue;
      const keptPos = originalToKeptIndex[kIndex];
      const x = kDistances[keptPos];
      if (!Number.isFinite(x)) continue;
      pushMarker(x, edgeEnergy, kind);
      addedDirect += 1;
    }
    if (addedDirect > 0) return;

    const candidateLines = resolveBandsFromEdgeIndex(record.band_index, rawBandsByGroupKey);
    if (candidateLines.length === 0) return;

    let extremum = isVbm ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY;
    for (const line of candidateLines) {
      for (let keptPos = 0; keptPos < keptIndices.length; keptPos += 1) {
        const rawEnergy = line[keptIndices[keptPos]];
        if (rawEnergy === null || !Number.isFinite(rawEnergy)) continue;
        const relative = rawEnergy - fermiEnergy;
        if (isVbm ? relative > extremum : relative < extremum) {
          extremum = relative;
        }
      }
    }
    if (!Number.isFinite(extremum) || Math.abs(extremum - edgeEnergy) > EDGE_OFF_PATH_TOLERANCE) {
      return;
    }
    for (const line of candidateLines) {
      for (let keptPos = 0; keptPos < keptIndices.length; keptPos += 1) {
        const rawEnergy = line[keptIndices[keptPos]];
        if (rawEnergy === null || !Number.isFinite(rawEnergy)) continue;
        const relative = rawEnergy - fermiEnergy;
        if (Math.abs(relative - extremum) <= 1e-4) {
          pushMarker(kDistances[keptPos], relative, kind);
        }
      }
    }
  };

  resolveEdge(vbmRecord, vbmEnergy, 'vbm');
  resolveEdge(cbmRecord, cbmEnergy, 'cbm');
  return markers;
}

function detectBandEdgeMarkers(
  kDistances: readonly number[],
  lines: ReadonlyArray<ReadonlyArray<number | null>>,
): BandEdgeMarker[] {
  let maxValence = Number.NEGATIVE_INFINITY;
  let minConduction = Number.POSITIVE_INFINITY;

  for (const values of lines) {
    const len = Math.min(kDistances.length, values.length);
    for (let i = 0; i < len; i += 1) {
      const y = values[i];
      if (y === null || !Number.isFinite(y)) continue;
      if (y <= 0) {
        if (y > maxValence) maxValence = y;
      } else if (y < minConduction) {
        minConduction = y;
      }
    }
  }

  if (
    !Number.isFinite(maxValence) ||
    !Number.isFinite(minConduction) ||
    minConduction - maxValence <= 1e-6
  ) {
    return [];
  }

  const xSpan = computeDistanceSpan(kDistances);
  const tolerance = Math.max(xSpan * 1e-5, EXPLICIT_X_TOLERANCE);
  const markers: BandEdgeMarker[] = [];

  const addMarkers = (energy: number, kind: 'vbm' | 'cbm') => {
    for (const values of lines) {
      const len = Math.min(kDistances.length, values.length);
      for (let i = 0; i < len; i += 1) {
        const y = values[i];
        if (y === null || Math.abs(y - energy) > 1e-6) continue;
        const x = kDistances[i];
        if (
          markers.some(
            (existing) =>
              existing.kind === kind &&
              Math.abs(existing.y - y) <= 1e-6 &&
              Math.abs(existing.x - x) <= tolerance,
          )
        ) {
          continue;
        }
        if (markers.filter((existing) => existing.kind === kind).length < 8) {
          markers.push({ x, y, kind, label: kind.toUpperCase() });
        }
      }
    }
  };

  addMarkers(maxValence, 'vbm');
  addMarkers(minConduction, 'cbm');
  return markers;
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
  const rawBandsByGroupKey = new Map<string, Array<Array<number | null> | null>>();
  let hasSpinDown = false;

  if (Array.isArray(payload.bands)) {
    const indexed: Array<Array<number | null> | null> = [];
    for (const rawRow of payload.bands) {
      const parsed = Array.isArray(rawRow) ? toNullableNumberArray(rawRow) : [];
      indexed.push(parsed.length > 0 ? parsed : null);
      if (parsed.length > 0) {
        rawBands.push({ spin: null, values: parsed });
      }
    }
    rawBandsByGroupKey.set('default', indexed);
  } else if (isPlainRecord(payload.bands)) {
    const bandEntries = Object.entries(payload.bands);
    const findKey = (targets: readonly string[]) =>
      bandEntries.find(([k]) => targets.includes(k.toLowerCase()))?.[0] ?? null;
    const upKey = findKey(['1', 'up', 'spin_up', 'alpha']);
    const downKey = findKey(['-1', 'down', 'spin_down', 'beta']);

    const parseIndexedRows = (rawGroup: unknown) => {
      const list = Array.isArray(rawGroup)
        ? rawGroup
        : isPlainRecord(rawGroup) && Array.isArray(rawGroup.array)
          ? rawGroup.array
          : [];
      const indexed: Array<Array<number | null> | null> = [];
      const valid: Array<Array<number | null>> = [];
      for (const rawRow of list) {
        const parsed = Array.isArray(rawRow) ? toNullableNumberArray(rawRow) : [];
        indexed.push(parsed.length > 0 ? parsed : null);
        if (parsed.length > 0) valid.push(parsed);
      }
      return { indexed, valid };
    };

    const upParsed = upKey ? parseIndexedRows(payload.bands[upKey]) : { indexed: [], valid: [] };
    const downParsed = downKey
      ? parseIndexedRows(payload.bands[downKey])
      : { indexed: [], valid: [] };
    if (upKey) rawBandsByGroupKey.set(upKey, upParsed.indexed);
    if (downKey) rawBandsByGroupKey.set(downKey, downParsed.indexed);

    const includeSpinDown = options.spinPolarized !== false && downParsed.valid.length > 0;
    for (const row of upParsed.valid) {
      rawBands.push({ spin: includeSpinDown ? 'up' : null, values: row });
    }
    if (includeSpinDown) {
      for (const row of downParsed.valid) {
        hasSpinDown = true;
        rawBands.push({ spin: 'down', values: row });
      }
    }
  } else {
    const valence = toNullableNumberArray(payload.valence);
    const conduction = toNullableNumberArray(payload.conduction);
    if (valence.length > 0) rawBands.push({ spin: null, values: valence });
    if (conduction.length > 0) rawBands.push({ spin: null, values: conduction });
  }

  if (rawBands.length === 0) return null;

  let length = Number.POSITIVE_INFINITY;
  for (const band of rawBands) {
    if (band.values.length < length) length = band.values.length;
  }
  if (!Number.isFinite(length) || length === 0) return null;

  const shiftedRawLines = rawBands.map((band) =>
    band.values.slice(0, length).map((v) => (v === null ? null : v - fermi)),
  );
  const explicitDist = toNumberArray(payload.distances ?? payload.x);
  const hasExplicitX = explicitDist.length >= length;
  const kpointCoords = parseFractionalCoords(payload.kpoints, length);
  const reciprocalMatrix = hasExplicitX ? null : extractReciprocalLatticeMatrix(payload);
  const branchTopology = collectBranchTopology(payload.branches, length);
  const candidateByIndex = collectBandTickCandidateMap(
    payload,
    kpointCoords,
    branchTopology.seamAfter,
    length,
  );

  const keptIndices: number[] = [];
  const kDistances: number[] = [];
  const originalToKeptIndex: number[] = Array.from({ length }, () => 0);
  const breakIndices: number[] = [];
  const rawTicks: HighSymmetryTick[] = [];

  for (let index = 0; index < length; index += 1) {
    const currentLabel = candidateByIndex.get(index);
    if (index === 0) {
      const startX = hasExplicitX ? explicitDist[0] : 0;
      keptIndices.push(0);
      kDistances.push(startX);
      originalToKeptIndex[0] = 0;
      if (currentLabel) rawTicks.push({ position: startX, label: currentLabel });
      continue;
    }

    const previousRaw = index - 1;
    const previousKept = keptIndices.length - 1;
    const previousLabel = candidateByIndex.get(previousRaw);
    const prevK = kpointCoords?.[previousRaw] ?? null;
    const currK = kpointCoords?.[index] ?? null;
    const hasBothKpoints = Boolean(prevK && currK);
    const isBranchBoundary = branchTopology.seamAfter.has(previousRaw);
    const isTwoPointBranch = branchTopology.twoPointSpans.has(`${previousRaw}:${index}`);
    const rawStepX = hasExplicitX ? explicitDist[index] - explicitDist[previousRaw] : 0;
    const sameExplicitX = hasExplicitX && Math.abs(rawStepX) <= EXPLICIT_X_TOLERANCE;
    const sameKpoint = Boolean(
      prevK &&
      currK &&
      (maxCoordDiff(prevK, currK) < KPOINT_DUPLICATE_TOLERANCE ||
        (isBranchBoundary && maxPeriodicCoordDiff(prevK, currK) < KPOINT_DUPLICATE_TOLERANCE)),
    );
    const adjacentSameSymbol = Boolean(
      previousLabel && currentLabel && previousLabel === currentLabel && !isTwoPointBranch,
    );
    const branchRoundedDuplicate = Boolean(
      isBranchBoundary &&
      adjacentSameSymbol &&
      prevK &&
      currK &&
      maxPeriodicCoordDiff(prevK, currK) < LABEL_MATCH_TOLERANCE,
    );
    const adjacentDiffSymbolSeam = Boolean(
      previousLabel &&
      currentLabel &&
      previousLabel !== currentLabel &&
      !isTwoPointBranch &&
      (sameExplicitX ||
        isBranchBoundary ||
        (previousRaw > 0 &&
          index < length - 1 &&
          !candidateByIndex.has(previousRaw - 1) &&
          !candidateByIndex.has(index + 1))),
    );

    const isDuplicatePoint = hasBothKpoints
      ? sameKpoint || branchRoundedDuplicate
      : adjacentSameSymbol ||
        (sameExplicitX &&
          !adjacentDiffSymbolSeam &&
          !isBranchBoundary &&
          hasConsistentLowEnergyBands(shiftedRawLines, previousRaw, index));
    if (isDuplicatePoint) {
      originalToKeptIndex[index] = previousKept;
      if (currentLabel) {
        rawTicks.push({ position: kDistances[previousKept], label: currentLabel });
      }
      continue;
    }

    const isDiscontinuousSeam =
      adjacentDiffSymbolSeam ||
      (isBranchBoundary &&
        (hasBothKpoints
          ? !sameKpoint
          : sameExplicitX ||
            Boolean(previousLabel && currentLabel && previousLabel !== currentLabel))) ||
      sameExplicitX;
    if (isDiscontinuousSeam) {
      // `breakIndices` stores the right-segment start index for `batchLineSeriesWithNullGaps`.
      const seamKeptIndex = keptIndices.length;
      breakIndices.push(seamKeptIndex);
      keptIndices.push(index);
      const seamX = kDistances[previousKept];
      kDistances.push(seamX);
      originalToKeptIndex[index] = seamKeptIndex;
      if (currentLabel) rawTicks.push({ position: seamX, label: currentLabel });
      continue;
    }

    const deltaX = hasExplicitX
      ? rawStepX
      : reciprocalMatrix && prevK && currK
        ? computeReciprocalDistance(prevK, currK, reciprocalMatrix)
        : 1;
    const nextX = kDistances[previousKept] + deltaX;
    keptIndices.push(index);
    kDistances.push(nextX);
    originalToKeptIndex[index] = keptIndices.length - 1;
    if (currentLabel) rawTicks.push({ position: nextX, label: currentLabel });
  }

  const mergedShiftedLines = shiftedRawLines.map((line) =>
    keptIndices.map((originalIndex) => {
      const value = line[originalIndex];
      return value === null ? null : Number(value.toFixed(6));
    }),
  );

  const allSeries: BandSeries[] = rawBands.map((band, idx) => ({
    id: `band-${idx}`,
    values: mergedShiftedLines[idx],
    spin: band.spin,
    socGroup: socSplit ? (idx % 2 === 0 ? 'bandA' : 'bandB') : null,
  }));

  const inWindow = allSeries.filter((s) =>
    s.values.some((v) => v !== null && v >= energyWindow[0] - 0.5 && v <= energyWindow[1] + 0.5),
  );
  const series = inWindow.length > 0 ? inWindow : allSeries;

  const ticks = mergeSymmetryTicks(rawTicks, EXPLICIT_X_TOLERANCE);
  const zeroGap = hasZeroBandGap(payload, options);
  let markers: BandEdgeMarker[] = [];
  if (!zeroGap) {
    const explicitMarkers = buildExplicitBandEdgeMarkers(
      payload,
      fermi,
      length,
      originalToKeptIndex,
      keptIndices,
      kDistances,
      rawBandsByGroupKey,
    );
    markers =
      explicitMarkers !== null
        ? explicitMarkers
        : detectBandEdgeMarkers(kDistances, mergedShiftedLines);
  }

  const resolvedBandGap =
    options.bandGap !== undefined
      ? options.bandGap
      : zeroGap
        ? 0
        : (extractPayloadBandGap(payload) ?? undefined);

  return {
    kDistances,
    series,
    highSymmetryTicks: ticks.length > 0 ? ticks : undefined,
    breakIndices: breakIndices.length > 0 ? breakIndices : undefined,
    markers: markers.length > 0 ? markers : undefined,
    fermiEnergy: 0,
    bandGap: resolvedBandGap,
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
    labelBase: string | undefined,
    densities: unknown,
    isTotal: boolean,
  ) => {
    const padToLength = (vals: Array<number | null>): Array<number | null> | null => {
      if (vals.length === 0) return null;
      if (vals.length >= energies.length) return vals.slice(0, energies.length);
      // Accept small off-by-one trailing truncation by padding null
      if (energies.length - vals.length <= 2) {
        return [...vals, ...Array.from({ length: energies.length - vals.length }, () => null)];
      }
      return null;
    };

    if (Array.isArray(densities) || (isPlainRecord(densities) && Array.isArray(densities.array))) {
      const vals = padToLength(toNullableNumberArray(densities));
      if (vals) {
        series.push({ id: idBase, label: labelBase, values: vals, isTotal });
      }
      return;
    }
    if (!isPlainRecord(densities)) return;

    const up = padToLength(toNullableNumberArray(densities['1'] ?? densities.up));
    const down = padToLength(toNullableNumberArray(densities['-1'] ?? densities.down));
    if (up && down && allowSpinDown) {
      hasSpin = true;
      series.push({
        id: `${idBase}_up`,
        label: labelBase ? `${labelBase} ↑` : undefined,
        values: up,
        spin: 'up',
        isTotal,
      });
      series.push({
        id: `${idBase}_down`,
        label: labelBase ? `${labelBase} ↓` : undefined,
        values: down.map((v) => (v === null ? null : -Math.abs(v))),
        spin: 'down',
        isTotal,
      });
    } else if (up) {
      series.push({ id: idBase, label: labelBase, values: up, isTotal });
    } else if (down && allowSpinDown) {
      hasSpin = true;
      series.push({
        id: `${idBase}_down`,
        label: labelBase ? `${labelBase} ↓` : undefined,
        values: down.map((v) => (v === null ? null : -Math.abs(v))),
        spin: 'down',
        isTotal,
      });
    }
  };

  if (totalBlock) {
    pushDensityDict('total', undefined, totalBlock.densities ?? totalBlock.density, true);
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
      undefined,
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
