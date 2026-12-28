import type { HighSymmetryTick } from '../schemas/electronic';

export type UnknownRecord = Record<string, unknown>;
export type Vec3 = readonly [number, number, number];
export type Matrix3 = readonly [Vec3, Vec3, Vec3];

export function isPlainRecord(value: unknown): value is UnknownRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Coerces numbers, numeric strings (e.g. "1.25"), and `{ value }` quantity envelopes to finite numbers.
 */
export function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (isPlainRecord(value) && 'value' in value) {
    return toFiniteNumber(value.value);
  }
  return null;
}

/**
 * Extracts a numeric array from plain arrays or `{ array: number[] }` envelopes (pymatgen/ASE style).
 */
export function toNumberArray(value: unknown): number[] {
  const source = isPlainRecord(value) && Array.isArray(value.array) ? value.array : value;
  if (!Array.isArray(source)) return [];
  const out: number[] = [];
  for (const item of source) {
    const n = toFiniteNumber(item);
    if (n !== null) out.push(n);
  }
  return out;
}

export function toNullableNumberArray(value: unknown): Array<number | null> {
  const source = isPlainRecord(value) && Array.isArray(value.array) ? value.array : value;
  if (!Array.isArray(source)) return [];
  return source.map((item) => toFiniteNumber(item));
}

/**
 * Unwraps common ml2ddb-cloud / artifact envelopes (`{ data }`, `{ payload }`, `{ value }`, JSON `content_text`).
 */
export function unwrapDatasetPayload(input: unknown): unknown {
  let current = input;
  for (let depth = 0; depth < 4; depth += 1) {
    if (typeof current === 'string') {
      try {
        current = JSON.parse(current) as unknown;
        continue;
      } catch {
        return null;
      }
    }
    if (!isPlainRecord(current)) return current;
    const record = current;

    if (typeof record.content_text === 'string' && record.data === undefined) {
      try {
        current = JSON.parse(record.content_text) as unknown;
        continue;
      } catch {
        // Fall through to inspect other keys
      }
    }
    if ('data' in record && record.data !== undefined && record.data !== null) {
      // Stop unwrapping if the current object already looks like a structured domain payload
      // or carries sibling metadata/kpath/pdos alongside nested `data`
      if (
        'bands' in record ||
        'frequencies' in record ||
        'energies' in record ||
        'rows' in record ||
        'columns' in record ||
        't' in record ||
        'kpath' in record ||
        'metadata' in record ||
        'branches' in record ||
        'labels' in record ||
        'frequency_unit' in record ||
        'pdos' in record ||
        'projected_dos' in record ||
        'efermi' in record
      ) {
        return record;
      }
      current = record.data;
      continue;
    }
    if ('payload' in record && record.payload !== undefined && record.payload !== null) {
      current = record.payload;
      continue;
    }
    if ('value' in record && isPlainRecord(record.value)) {
      current = record.value;
      continue;
    }
    break;
  }
  return current;
}

const UNICODE_SUBSCRIPTS: Readonly<Record<string, string>> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
};

function toUnicodeSubscript(value: string): string {
  return value.replace(/[0-9+-]/g, (char) => UNICODE_SUBSCRIPTS[char] ?? char);
}

function formatSingleSymmetrySymbol(raw: string): string {
  return raw
    .replaceAll('$', '')
    .replace(/\\(?:mathrm|text|mathbf|mathit)\{([^}]*)\}/gu, '$1')
    .replace(/\\prime\b/gu, '′')
    .replace(/\^\{\s*[′']\s*\}|\^'/gu, '′')
    .replace(/(?<![A-Za-z])(?:\\{1,2})?Gamma(?![A-Za-z])/giu, 'Γ')
    .replace(/(?<![A-Za-z])(?:\\{1,2})?Sigma(?![A-Za-z])/gu, 'Σ')
    .replace(/(?<![A-Za-z])(?:\\{1,2})?Delta(?![A-Za-z])/gu, 'Δ')
    .replace(/(?<![A-Za-z])(?:\\{1,2})?Lambda(?![A-Za-z])/gu, 'Λ')
    .replace(/(?<![A-Za-z])(?:\\{1,2})?Omega(?![A-Za-z])/gu, 'Ω')
    .replace(/_\{([^}]+)\}/gu, (_, sub: string) => toUnicodeSubscript(sub))
    .replace(/_([0-9+-]+)/gu, (_, sub: string) => toUnicodeSubscript(sub))
    .replace(
      /([A-ZΓΣΔΛΩ])([0-9]+)\b/gu,
      (_, symbol: string, digits: string) => `${symbol}${toUnicodeSubscript(digits)}`,
    )
    .replaceAll('{', '')
    .replaceAll('}', '')
    .replaceAll('\\', '')
    .trim();
}

/**
 * Formats crystallographic high-symmetry symbols: supports Greek letters (`Gamma`/`Sigma`/`Delta`/
 * `Lambda`/`Omega`), LaTeX/numeric subscripts (`R2` → `R₂`, `\Sigma0` → `Σ₀`), primes, and `X|Y` seams.
 */
export function formatSymmetrySymbol(raw: string): string {
  return raw
    .split('|')
    .map((part) => formatSingleSymmetrySymbol(part))
    .filter(Boolean)
    .join('|');
}

export function mergeTickLabelText(previousLabel: string, nextLabel: string): string {
  const labels = previousLabel.split('|').filter(Boolean);
  for (const part of nextLabel.split('|').filter(Boolean)) {
    if (!labels.includes(part)) labels.push(part);
  }
  return labels.join('|');
}

export function mergeSymmetryTicks(
  ticks: readonly HighSymmetryTick[],
  tolerance = 1e-6,
): HighSymmetryTick[] {
  const merged: HighSymmetryTick[] = [];
  for (const tick of ticks) {
    if (!tick.label || !Number.isFinite(tick.position)) continue;
    const previous = merged[merged.length - 1];
    if (previous && Math.abs(previous.position - tick.position) <= tolerance) {
      previous.label = mergeTickLabelText(previous.label, tick.label);
      continue;
    }
    merged.push({ position: tick.position, label: tick.label });
  }
  return merged;
}

export function parseFractionalCoords(value: unknown, length: number): Array<Vec3 | null> | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  let validCount = 0;
  const parsed = value.slice(0, length).map((point): Vec3 | null => {
    const coords = toNumberArray(point);
    if (coords.length !== 3) return null;
    validCount += 1;
    return [coords[0], coords[1], coords[2]];
  });
  return validCount > 0 ? parsed : null;
}

export function maxCoordDiff(first: Vec3, second: Vec3): number {
  return Math.max(
    Math.abs(first[0] - second[0]),
    Math.abs(first[1] - second[1]),
    Math.abs(first[2] - second[2]),
  );
}

export function maxPeriodicCoordDiff(first: Vec3, second: Vec3): number {
  const d0 = first[0] - second[0];
  const d1 = first[1] - second[1];
  const d2 = first[2] - second[2];
  return Math.max(
    Math.abs(d0 - Math.round(d0)),
    Math.abs(d1 - Math.round(d1)),
    Math.abs(d2 - Math.round(d2)),
  );
}

function parseMatrix3(value: unknown): Matrix3 | null {
  const raw = isPlainRecord(value) && 'matrix' in value ? value.matrix : value;
  if (!Array.isArray(raw) || raw.length !== 3) return null;
  const rows: Vec3[] = [];
  for (const row of raw) {
    const coords = toNumberArray(row);
    if (coords.length !== 3) return null;
    rows.push([coords[0], coords[1], coords[2]]);
  }
  return [rows[0], rows[1], rows[2]];
}

/** Computes physics-convention reciprocal lattice matrix B = 2π (A⁻¹)ᵀ (rows b₁, b₂, b₃ in Å⁻¹). */
function computeReciprocalFromDirect(direct: Matrix3): Matrix3 | null {
  const [a1, a2, a3] = direct;
  const c23: Vec3 = [
    a2[1] * a3[2] - a2[2] * a3[1],
    a2[2] * a3[0] - a2[0] * a3[2],
    a2[0] * a3[1] - a2[1] * a3[0],
  ];
  const volume = a1[0] * c23[0] + a1[1] * c23[1] + a1[2] * c23[2];
  if (!Number.isFinite(volume) || Math.abs(volume) <= 1e-12) return null;

  const scale = (2 * Math.PI) / volume;
  const c31: Vec3 = [
    a3[1] * a1[2] - a3[2] * a1[1],
    a3[2] * a1[0] - a3[0] * a1[2],
    a3[0] * a1[1] - a3[1] * a1[0],
  ];
  const c12: Vec3 = [
    a1[1] * a2[2] - a1[2] * a2[1],
    a1[2] * a2[0] - a1[0] * a2[2],
    a1[0] * a2[1] - a1[1] * a2[0],
  ];
  return [
    [c23[0] * scale, c23[1] * scale, c23[2] * scale],
    [c31[0] * scale, c31[1] * scale, c31[2] * scale],
    [c12[0] * scale, c12[1] * scale, c12[2] * scale],
  ];
}

export function extractReciprocalLatticeMatrix(payload: UnknownRecord): Matrix3 | null {
  const directReciprocal =
    parseMatrix3(payload.lattice_rec) ??
    parseMatrix3(payload.reciprocal_lattice) ??
    (isPlainRecord(payload.metadata) ? parseMatrix3(payload.metadata.reciprocal_lattice) : null);
  if (directReciprocal) return directReciprocal;

  const directLattice =
    (isPlainRecord(payload.structure) ? parseMatrix3(payload.structure.lattice) : null) ??
    parseMatrix3(payload.lattice);
  return directLattice ? computeReciprocalFromDirect(directLattice) : null;
}

export function computeReciprocalDistance(first: Vec3, second: Vec3, matrix: Matrix3): number {
  const df0 = second[0] - first[0];
  const df1 = second[1] - first[1];
  const df2 = second[2] - first[2];
  const kx = df0 * matrix[0][0] + df1 * matrix[1][0] + df2 * matrix[2][0];
  const ky = df0 * matrix[0][1] + df1 * matrix[1][1] + df2 * matrix[2][1];
  const kz = df0 * matrix[0][2] + df1 * matrix[1][2] + df2 * matrix[2][2];
  return Math.hypot(kx, ky, kz);
}
