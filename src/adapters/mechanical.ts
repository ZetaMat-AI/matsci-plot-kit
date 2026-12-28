import type {
  MechanicalPolarData,
  MechanicalPolarPoint,
  MechanicalPolarSeries,
  StiffnessTensor2D,
} from '../schemas/mechanical';
import { deriveMechanicalPolarFromStiffness2D } from './math';
import {
  isPlainRecord,
  toFiniteNumber,
  toNumberArray,
  unwrapDatasetPayload,
  type UnknownRecord,
} from './utils';

function maybeRadiansToDegrees(points: MechanicalPolarPoint[]): MechanicalPolarPoint[] {
  let maxAbs = 0;
  for (const pt of points) {
    const abs = Math.abs(pt.angleDeg);
    if (abs > maxAbs) maxAbs = abs;
  }
  if (maxAbs > 0 && maxAbs <= Math.PI * 2.1) {
    return points.map((pt) => ({
      angleDeg: (pt.angleDeg * 180) / Math.PI,
      value: pt.value,
    }));
  }
  return points;
}

function normalizeMechanicalUnit(rawUnit: string | undefined): string | undefined {
  if (rawUnit === undefined) return undefined;
  const trimmed = rawUnit.trim();
  if (!trimmed || trimmed === '无量纲' || trimmed.toLowerCase() === 'dimensionless') return '';
  return trimmed;
}

function parseDirectionalSeries(raw: unknown, defaultUnit?: string): MechanicalPolarSeries | null {
  if (!raw) return null;
  const resolvedDefaultUnit = normalizeMechanicalUnit(defaultUnit);

  if (Array.isArray(raw)) {
    // Plain number[] or numeric-string[] assumed uniformly spaced over 0..360
    const isScalarList =
      raw.length >= 3 && (typeof raw[0] === 'number' || typeof raw[0] === 'string');
    if (isScalarList) {
      const nums = toNumberArray(raw);
      if (nums.length >= 3) {
        const step = 360 / nums.length;
        return {
          points: nums.map((value, idx) => ({ angleDeg: idx * step, value })),
          unit: resolvedDefaultUnit,
        };
      }
    }
    const pts: MechanicalPolarPoint[] = [];
    for (const row of raw) {
      if (!isPlainRecord(row)) continue;
      const angle = toFiniteNumber(row.angleDeg ?? row.angle ?? row.theta ?? row.degrees);
      const val = toFiniteNumber(row.value ?? row.y);
      if (angle !== null && val !== null) {
        pts.push({ angleDeg: angle, value: val });
      }
    }
    if (pts.length >= 3) {
      return { points: maybeRadiansToDegrees(pts), unit: resolvedDefaultUnit };
    }
    return null;
  }

  if (!isPlainRecord(raw)) return null;

  const angles = toNumberArray(raw.angles ?? raw.theta ?? raw.degrees);
  const values = toNumberArray(raw.values ?? raw.data);
  if (angles.length >= 3 && angles.length === values.length) {
    const pts = angles.map((angleDeg, i) => ({ angleDeg, value: values[i] }));
    return {
      points: maybeRadiansToDegrees(pts),
      unit: typeof raw.unit === 'string' ? normalizeMechanicalUnit(raw.unit) : resolvedDefaultUnit,
    };
  }

  // Numeric-keyed angle map: { "0": 120, "5": 118, ... }
  const mapPts: MechanicalPolarPoint[] = [];
  for (const [k, v] of Object.entries(raw)) {
    if (k.trim() === '') continue;
    const angle = Number(k);
    const val = toFiniteNumber(v);
    if (Number.isFinite(angle) && val !== null) {
      mapPts.push({ angleDeg: angle, value: val });
    }
  }
  if (mapPts.length >= 3) {
    return { points: maybeRadiansToDegrees(mapPts), unit: resolvedDefaultUnit };
  }
  return null;
}

function parseStiffnessTensor(raw: unknown): StiffnessTensor2D | null {
  if (!raw) return null;

  if (Array.isArray(raw)) {
    // 3x3 or 6x6 Voigt matrix (preserving null cells alongside 0.0!)
    const getCell = (r: number, c: number): number | null => {
      const row = raw[r];
      if (!Array.isArray(row)) return null;
      return toFiniteNumber(row[c]);
    };
    const c11 = getCell(0, 0);
    const c12 = getCell(0, 1);
    const c22 = getCell(1, 1);
    const is6x6 = raw.length >= 6;
    const c66 = is6x6 ? getCell(5, 5) : getCell(2, 2);
    if (c11 === null || c12 === null || c22 === null || c66 === null) return null;
    const c16 = (is6x6 ? getCell(0, 5) : getCell(0, 2)) ?? 0;
    const c26 = (is6x6 ? getCell(1, 5) : getCell(1, 2)) ?? 0;
    return { c11, c12, c22, c66, c16, c26, unit: 'N/m' };
  }

  if (isPlainRecord(raw)) {
    const nestedMatrix = raw.matrix ?? raw.values ?? raw.data ?? raw.array ?? raw.tensor;
    if (Array.isArray(nestedMatrix)) {
      return parseStiffnessTensor(nestedMatrix);
    }
    const c11 = toFiniteNumber(raw.c11 ?? raw.C11 ?? raw['11']);
    const c12 = toFiniteNumber(raw.c12 ?? raw.C12 ?? raw['12'] ?? raw['21']);
    const c22 = toFiniteNumber(raw.c22 ?? raw.C22 ?? raw['22']);
    if (c11 === null || c12 === null || c22 === null) return null;
    const c66 = toFiniteNumber(raw.c66 ?? raw.C66 ?? raw['66']) ?? (c11 - c12) / 2;
    const c16 = toFiniteNumber(raw.c16 ?? raw.C16 ?? raw['16']) ?? 0;
    const c26 = toFiniteNumber(raw.c26 ?? raw.C26 ?? raw['26']) ?? 0;
    return {
      c11,
      c12,
      c22,
      c66,
      c16,
      c26,
      unit: typeof raw.unit === 'string' ? (normalizeMechanicalUnit(raw.unit) ?? 'N/m') : 'N/m',
    };
  }

  return null;
}

function parseAngularResponseRows(
  rows: readonly unknown[],
  unitsMap?: UnknownRecord | null,
): MechanicalPolarData | null {
  const youngs: MechanicalPolarPoint[] = [];
  const poisson: MechanicalPolarPoint[] = [];
  const shear: MechanicalPolarPoint[] = [];
  let youngsUnit = typeof unitsMap?.youngs_modulus === 'string' ? unitsMap.youngs_modulus : 'N/m';
  let shearUnit = typeof unitsMap?.shear_modulus === 'string' ? unitsMap.shear_modulus : 'N/m';

  for (const row of rows) {
    if (!isPlainRecord(row)) continue;
    const theta = toFiniteNumber(row.theta ?? row.angle ?? row.angleDeg);
    if (theta === null) continue;

    const rawY = row.youngs_modulus ?? row.young_modulus ?? row.youngsModulus;
    const yVal = toFiniteNumber(rawY);
    if (yVal !== null) {
      youngs.push({ angleDeg: theta, value: yVal });
      if (isPlainRecord(rawY) && typeof rawY.unit === 'string') youngsUnit = rawY.unit;
    }

    const rawP = row.poisson_ratio ?? row.poissons_ratio ?? row.poissonRatio;
    const pVal = toFiniteNumber(rawP);
    if (pVal !== null) {
      poisson.push({ angleDeg: theta, value: pVal });
    }

    const rawG = row.shear_modulus ?? row.shearModulus;
    const gVal = toFiniteNumber(rawG);
    if (gVal !== null) {
      shear.push({ angleDeg: theta, value: gVal });
      if (isPlainRecord(rawG) && typeof rawG.unit === 'string') shearUnit = rawG.unit;
    }
  }

  if (youngs.length < 3 && poisson.length < 3 && shear.length < 3) return null;
  return {
    youngsModulus:
      youngs.length >= 3 ? { points: maybeRadiansToDegrees(youngs), unit: youngsUnit } : null,
    poissonsRatio:
      poisson.length >= 3 ? { points: maybeRadiansToDegrees(poisson), unit: '' } : null,
    shearModulus:
      shear.length >= 3 ? { points: maybeRadiansToDegrees(shear), unit: shearUnit } : null,
  };
}

/**
 * Adapts `ml2ddb-cloud` `mechanical` sections, `angular_response` row arrays,
 * directional maps, and `elastic_matrix` / `elastic_constants_cij` / `stiffness_tensor` payloads
 * into canonical `MechanicalPolarData`.
 */
export function adaptMechanicalPolar(raw: unknown): MechanicalPolarData | null {
  const payload = unwrapDatasetPayload(raw);
  if (!payload) return null;

  if (Array.isArray(payload)) {
    return parseAngularResponseRows(payload);
  }
  if (!isPlainRecord(payload)) return null;

  const unwrappedRecord = isPlainRecord(payload.mechanical_properties)
    ? payload.mechanical_properties
    : isPlainRecord(payload.mechanicalProperties)
      ? payload.mechanicalProperties
      : isPlainRecord(payload.mechanical)
        ? payload.mechanical
        : payload;

  const unitsMap = isPlainRecord(unwrappedRecord.units)
    ? unwrappedRecord.units
    : isPlainRecord(payload.units)
      ? payload.units
      : null;

  const tensor = parseStiffnessTensor(
    unwrappedRecord.elastic_matrix ??
      unwrappedRecord.elasticMatrix ??
      unwrappedRecord.elastic_constants_cij ??
      unwrappedRecord.elasticConstantsCij ??
      unwrappedRecord.elastic_constants ??
      unwrappedRecord.stiffness_tensor ??
      unwrappedRecord.stiffnessTensor ??
      payload.elastic_matrix ??
      payload.elasticMatrix ??
      payload.stiffness_tensor ??
      payload.stiffnessTensor,
  );
  const derivedFromTensor = tensor ? deriveMechanicalPolarFromStiffness2D(tensor) : null;

  if (Array.isArray(unwrappedRecord.angular_response)) {
    const parsed = parseAngularResponseRows(unwrappedRecord.angular_response, unitsMap);
    if (parsed) {
      return {
        youngsModulus: parsed.youngsModulus ?? derivedFromTensor?.youngsModulus ?? null,
        poissonsRatio: parsed.poissonsRatio ?? derivedFromTensor?.poissonsRatio ?? null,
        shearModulus: parsed.shearModulus ?? derivedFromTensor?.shearModulus ?? null,
        stiffnessTensor: tensor,
      };
    }
  }
  if (Array.isArray(unwrappedRecord.data)) {
    const parsed = parseAngularResponseRows(unwrappedRecord.data, unitsMap);
    if (parsed) {
      return {
        youngsModulus: parsed.youngsModulus ?? derivedFromTensor?.youngsModulus ?? null,
        poissonsRatio: parsed.poissonsRatio ?? derivedFromTensor?.poissonsRatio ?? null,
        shearModulus: parsed.shearModulus ?? derivedFromTensor?.shearModulus ?? null,
        stiffnessTensor: tensor,
      };
    }
  }

  const directional = isPlainRecord(unwrappedRecord.directional_properties)
    ? unwrappedRecord.directional_properties
    : isPlainRecord(unwrappedRecord.directionalProperties)
      ? unwrappedRecord.directionalProperties
      : isPlainRecord(unwrappedRecord.anisotropy)
        ? unwrappedRecord.anisotropy
        : unwrappedRecord;

  const youngs = parseDirectionalSeries(
    directional.youngs_modulus ??
      directional.young_modulus ??
      directional.in_plane_young_modulus ??
      directional.directional_young_modulus ??
      directional.youngsModulus ??
      directional.youngModulus ??
      directional.inPlaneYoungModulus ??
      directional.directionalYoungModulus,
    'N/m',
  );
  const poisson = parseDirectionalSeries(
    directional.poisson_ratio ??
      directional.poissons_ratio ??
      directional.directional_poisson_ratio ??
      directional.poissonRatio ??
      directional.directionalPoissonRatio,
    '',
  );
  const shear = parseDirectionalSeries(
    directional.shear_modulus ??
      directional.in_plane_shear_modulus ??
      directional.directional_shear_modulus ??
      directional.shearModulus ??
      directional.inPlaneShearModulus ??
      directional.directionalShearModulus,
    'N/m',
  );

  if (youngs || poisson || shear) {
    return {
      youngsModulus: youngs ?? derivedFromTensor?.youngsModulus ?? null,
      poissonsRatio: poisson ?? derivedFromTensor?.poissonsRatio ?? null,
      shearModulus: shear ?? derivedFromTensor?.shearModulus ?? null,
      stiffnessTensor: tensor,
    };
  }

  if (derivedFromTensor) {
    return derivedFromTensor;
  }

  return null;
}
