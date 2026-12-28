import {
  EV_NM_CONVERSION_CONSTANT,
  type OpticalSpectrumData,
  type OpticalSpectrumPoint,
} from '../schemas/optical';
import { isPlainRecord, toFiniteNumber, unwrapDatasetPayload, type UnknownRecord } from './utils';

function buildPoint(
  energyEv: number | null,
  wavelengthRaw: number | null,
  absorbX: number | null,
  absorbY: number | null,
  anisotropyRaw: number | null,
): OpticalSpectrumPoint | null {
  if (energyEv === null || (absorbX === null && absorbY === null)) return null;
  const wavelengthNm =
    wavelengthRaw !== null && wavelengthRaw > 0
      ? wavelengthRaw
      : energyEv > 0
        ? Number((EV_NM_CONVERSION_CONSTANT / energyEv).toFixed(2))
        : undefined;
  const anisotropyRatio =
    anisotropyRaw !== null
      ? anisotropyRaw
      : absorbX !== null && absorbY !== null && Math.abs(absorbY) > 1e-12
        ? absorbX / absorbY
        : null;

  return {
    energyEv,
    wavelengthNm,
    absorbX,
    absorbY,
    anisotropyRatio,
  };
}

function normalizeHeaderKey(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '_')
    .replace(/^_+|_+$/gu, '');
}

function findColumnIndex(headers: readonly string[], candidates: readonly string[]): number {
  const normalized = headers.map(normalizeHeaderKey);
  for (const name of candidates) {
    const idx = normalized.indexOf(name);
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseDelimitedOpticalText(text: string): { header: string[]; rows: string[][] } | null {
  const lines = text
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));
  if (lines.length === 0) return null;

  const firstLine = lines[0];
  const delimiter = firstLine.includes(',')
    ? ','
    : firstLine.includes('\t')
      ? '\t'
      : firstLine.includes(';')
        ? ';'
        : /\s+/u;
  const splitRow = (line: string) =>
    (typeof delimiter === 'string' ? line.split(delimiter) : line.split(delimiter)).map((cell) =>
      cell.trim(),
    );

  const firstCells = splitRow(firstLine);
  const firstRowIsHeader = firstCells.some((cell) => cell !== '' && toFiniteNumber(cell) === null);
  const header = firstRowIsHeader ? firstCells : [];
  const dataLines = firstRowIsHeader ? lines.slice(1) : lines;
  const rows = dataLines.map(splitRow).filter((row) => row.length >= 2);
  if (rows.length === 0) return null;
  return { header, rows };
}

/**
 * Adapts `ml2ddb-cloud` `optics_raw_csv` / `OPTICS_RAW_DATA` payloads (transposed `columns`,
 * `{ header, rows }` with positional or named columns, object rows, 2D arrays, raw CSV/TSV text,
 * stringified numeric cells, and both legacy `energy` and new `energy_ev` dialects)
 * into canonical `OpticalSpectrumData`.
 */
export function adaptOpticalSpectrum(raw: unknown): OpticalSpectrumData | null {
  const rawString =
    typeof raw === 'string'
      ? raw
      : isPlainRecord(raw) && typeof raw.content_text === 'string' && raw.data === undefined
        ? raw.content_text
        : isPlainRecord(raw) && typeof raw.optics_raw_csv === 'string'
          ? raw.optics_raw_csv
          : isPlainRecord(raw) && typeof raw.opticsRawCsv === 'string'
            ? raw.opticsRawCsv
            : null;

  let unwrapped = unwrapDatasetPayload(raw);
  if (!unwrapped && rawString) {
    unwrapped = parseDelimitedOpticalText(rawString);
  }
  if (!unwrapped) return null;

  let container: unknown = unwrapped;
  if (isPlainRecord(unwrapped) && (unwrapped.optics_raw_csv || unwrapped.opticsRawCsv)) {
    const nested = unwrapped.optics_raw_csv ?? unwrapped.opticsRawCsv;
    container =
      typeof nested === 'string'
        ? (unwrapDatasetPayload(nested) ?? parseDelimitedOpticalText(nested))
        : unwrapDatasetPayload(nested);
  }

  if (!container) return null;

  const points: OpticalSpectrumPoint[] = [];
  let absorptionUnit: string | undefined;
  if (isPlainRecord(container)) {
    const rawUnit = container.absorption_unit ?? container.absorptionUnit;
    if (typeof rawUnit === 'string' && rawUnit.trim()) {
      absorptionUnit = rawUnit.trim();
    }
  }

  const parseTabular = (headers: readonly string[], rows: readonly unknown[]) => {
    const eIdx = headers.length > 0 ? findColumnIndex(headers, ['energy_ev', 'energy']) : 0;
    const wIdx =
      headers.length > 0
        ? findColumnIndex(headers, ['energy_nm', 'wavelength_nm', 'wavelength'])
        : 1;
    const xIdx = headers.length > 0 ? findColumnIndex(headers, ['absorb_x', 'absorption_x']) : 8;
    const yIdx = headers.length > 0 ? findColumnIndex(headers, ['absorb_y', 'absorption_y']) : 9;
    const rIdx =
      headers.length > 0 ? findColumnIndex(headers, ['absorb_x_y_ratio', 'anisotropy_ratio']) : 11;

    for (const row of rows) {
      if (Array.isArray(row)) {
        if (headers.length === 0 && row.length < 12) continue;
        const pt = buildPoint(
          eIdx >= 0 ? toFiniteNumber(row[eIdx]) : null,
          wIdx >= 0 ? toFiniteNumber(row[wIdx]) : null,
          xIdx >= 0 ? toFiniteNumber(row[xIdx]) : null,
          yIdx >= 0 ? toFiniteNumber(row[yIdx]) : null,
          rIdx >= 0 ? toFiniteNumber(row[rIdx]) : null,
        );
        if (pt) points.push(pt);
      } else if (isPlainRecord(row)) {
        const pt = parseOpticalObjectRow(row);
        if (pt) points.push(pt);
      }
    }
  };

  if (isPlainRecord(container) && isPlainRecord(container.columns)) {
    const cols = container.columns;
    const energies = Array.isArray(cols.energy_ev)
      ? cols.energy_ev
      : Array.isArray(cols.energy)
        ? cols.energy
        : [];
    const wavelengths = Array.isArray(cols.energy_nm)
      ? cols.energy_nm
      : Array.isArray(cols.wavelength_nm)
        ? cols.wavelength_nm
        : [];
    const absX = Array.isArray(cols.absorb_x) ? cols.absorb_x : [];
    const absY = Array.isArray(cols.absorb_y) ? cols.absorb_y : [];
    const ratio = Array.isArray(cols.absorb_x_y_ratio) ? cols.absorb_x_y_ratio : [];

    for (let i = 0; i < energies.length; i += 1) {
      const pt = buildPoint(
        toFiniteNumber(energies[i]),
        toFiniteNumber(wavelengths[i]),
        toFiniteNumber(absX[i]),
        toFiniteNumber(absY[i]),
        toFiniteNumber(ratio[i]),
      );
      if (pt) points.push(pt);
    }
  } else if (isPlainRecord(container) && Array.isArray(container.rows)) {
    const headers = Array.isArray(container.header)
      ? container.header.filter((h): h is string => typeof h === 'string')
      : [];
    parseTabular(headers, container.rows);
  } else if (Array.isArray(container)) {
    if (
      container.length > 1 &&
      Array.isArray(container[0]) &&
      container[0].every((cell) => typeof cell === 'string')
    ) {
      parseTabular(container[0] as string[], container.slice(1));
    } else if (container.length > 0 && Array.isArray(container[0])) {
      parseTabular([], container);
    } else {
      for (const row of container) {
        if (!isPlainRecord(row)) continue;
        const pt = parseOpticalObjectRow(row);
        if (pt) points.push(pt);
      }
    }
  }

  if (points.length === 0) return null;

  return {
    points,
    energyUnit: 'eV',
    wavelengthUnit: 'nm',
    ...(absorptionUnit ? { absorptionUnit } : {}),
  };
}

function parseOpticalObjectRow(row: UnknownRecord): OpticalSpectrumPoint | null {
  return buildPoint(
    toFiniteNumber(row.energyEv ?? row.energy_ev ?? row.energy),
    toFiniteNumber(row.wavelengthNm ?? row.energy_nm ?? row.wavelength_nm),
    toFiniteNumber(row.absorbX ?? row.absorb_x ?? row.absorption_x),
    toFiniteNumber(row.absorbY ?? row.absorb_y ?? row.absorption_y),
    toFiniteNumber(row.anisotropyRatio ?? row.absorb_x_y_ratio),
  );
}
