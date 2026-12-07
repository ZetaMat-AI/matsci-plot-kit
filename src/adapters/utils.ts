export type UnknownRecord = Record<string, unknown>;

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
      if (
        'bands' in record ||
        'frequencies' in record ||
        'energies' in record ||
        'rows' in record ||
        'columns' in record ||
        't' in record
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

export function formatSymmetrySymbol(raw: string): string {
  return raw
    .replaceAll('$', '')
    .replace(/\\+Gamma/gi, 'Γ')
    .replace(/\bGamma\b/g, 'Γ')
    .replace(/\\+Sigma/gi, 'Σ')
    .replace(/\\+Delta/gi, 'Δ')
    .replace(/\\+Lambda/gi, 'Λ')
    .trim();
}
