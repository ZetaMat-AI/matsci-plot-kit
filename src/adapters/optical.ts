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

function findColumnIndex(headers: readonly string[], candidates: readonly string[]): number {
  const normalized = headers.map((h) => h.trim().toLowerCase());
  for (const name of candidates) {
    const idx = normalized.indexOf(name);
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Adapts `ml2ddb-cloud` `optics_raw_csv` / `OPTICS_RAW_DATA` payloads (transposed `columns`,
 * `{ header, rows }` with positional or named columns, object rows, stringified numeric cells,
 * and both legacy `energy` and new `energy_ev` dialects) into canonical `OpticalSpectrumData`.
 */
export function adaptOpticalSpectrum(raw: unknown): OpticalSpectrumData | null {
  const unwrapped = unwrapDatasetPayload(raw);
  if (!unwrapped) return null;

  const container: unknown =
    isPlainRecord(unwrapped) && (unwrapped.optics_raw_csv || unwrapped.opticsRawCsv)
      ? unwrapDatasetPayload(unwrapped.optics_raw_csv ?? unwrapped.opticsRawCsv)
      : unwrapped;

  if (!container) return null;

  const points: OpticalSpectrumPoint[] = [];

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

    const eIdx = headers.length > 0 ? findColumnIndex(headers, ['energy_ev', 'energy']) : 0;
    const wIdx =
      headers.length > 0
        ? findColumnIndex(headers, ['energy_nm', 'wavelength_nm', 'wavelength'])
        : 1;
    const xIdx = headers.length > 0 ? findColumnIndex(headers, ['absorb_x', 'absorption_x']) : 8;
    const yIdx = headers.length > 0 ? findColumnIndex(headers, ['absorb_y', 'absorption_y']) : 9;
    const rIdx =
      headers.length > 0 ? findColumnIndex(headers, ['absorb_x_y_ratio', 'anisotropy_ratio']) : 11;

    for (const row of container.rows) {
      if (Array.isArray(row)) {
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
  } else if (Array.isArray(container)) {
    for (const row of container) {
      if (!isPlainRecord(row)) continue;
      const pt = parseOpticalObjectRow(row);
      if (pt) points.push(pt);
    }
  }

  if (points.length === 0) return null;

  return {
    points,
    energyUnit: 'eV',
    wavelengthUnit: 'nm',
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
