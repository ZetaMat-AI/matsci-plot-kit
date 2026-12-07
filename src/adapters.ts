import { EV_NM_CONVERSION_CONSTANT } from './schemas/optical';
import type {
  MechanicalPolarData,
  MechanicalPolarPoint,
  StiffnessTensor2D,
} from './schemas/mechanical';
import type { BinaryHullSegment, BinaryPhasePoint } from './schemas/phaseDiagram';
import { THZ_TO_CM1, type PhononFrequencyUnit } from './schemas/phonon';

/**
 * Converts photon energy (eV) to wavelength (nm) via λ = 1239.84193 / E.
 */
export function energyEvToWavelengthNm(energyEv: number): number | null {
  if (!Number.isFinite(energyEv) || energyEv <= 0) return null;
  return EV_NM_CONVERSION_CONSTANT / energyEv;
}

/**
 * Converts phonon frequency between THz and cm⁻¹.
 */
export function convertPhononFrequency(
  value: number,
  from: PhononFrequencyUnit,
  to: PhononFrequencyUnit,
): number {
  if (from === to) return value;
  return from === 'THz' ? value * THZ_TO_CM1 : value / THZ_TO_CM1;
}

/**
 * Derives 2D in-plane directional Young's modulus E(θ), Poisson's ratio ν(θ), and shear modulus G(θ)
 * from a general 2D Voigt stiffness matrix (supports both orthotropic and oblique c16/c26 terms).
 */
export function deriveMechanicalPolarFromStiffness2D(
  tensor: StiffnessTensor2D,
  stepDeg = 5,
): MechanicalPolarData {
  const { c11, c12, c22, c66, c16 = 0, c26 = 0, unit = 'N/m' } = tensor;

  // Invert symmetric 3x3 Voigt stiffness matrix [[c11, c12, c16], [c12, c22, c26], [c16, c26, c66]]
  const m11 = c22 * c66 - c26 * c26;
  const m12 = -(c12 * c66 - c26 * c16);
  const m13 = c12 * c26 - c22 * c16;
  const m22 = c11 * c66 - c16 * c16;
  const m23 = -(c11 * c26 - c12 * c16);
  const m33 = c11 * c22 - c12 * c12;
  const det = c11 * m11 + c12 * m12 + c16 * m13;

  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) {
    return { stiffnessTensor: tensor };
  }

  const s11 = m11 / det;
  const s12 = m12 / det;
  const s16 = m13 / det;
  const s22 = m22 / det;
  const s26 = m23 / det;
  const s66 = m33 / det;

  const youngs: MechanicalPolarPoint[] = [];
  const poisson: MechanicalPolarPoint[] = [];
  const shear: MechanicalPolarPoint[] = [];

  const safeStep = Math.max(1, Math.min(30, stepDeg));
  for (let angleDeg = 0; angleDeg <= 360; angleDeg += safeStep) {
    const rad = (angleDeg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const c2 = c * c;
    const s2 = s * s;
    const c4 = c2 * c2;
    const s4 = s2 * s2;
    const c3s = c2 * c * s;
    const cs3 = c * s2 * s;

    const s11Prime = s11 * c4 + (2 * s12 + s66) * c2 * s2 + s22 * s4 + s16 * c3s + s26 * cs3;
    const s12Prime =
      (s11 + s22 - s66) * c2 * s2 + s12 * (c4 + s4) + 0.5 * (s26 - s16) * (c3s - cs3);
    const s66Prime =
      4 * (s11 + s22 - 2 * s12) * c2 * s2 +
      s66 * (c2 - s2) * (c2 - s2) +
      2 * (s26 - s16) * (c2 - s2) * (2 * c * s);

    if (Math.abs(s11Prime) > 1e-12) {
      youngs.push({ angleDeg, value: 1 / s11Prime });
      poisson.push({ angleDeg, value: -s12Prime / s11Prime });
    }
    if (Math.abs(s66Prime) > 1e-12) {
      shear.push({ angleDeg, value: 1 / s66Prime });
    }
  }

  return {
    youngsModulus: youngs.length >= 3 ? { points: youngs, unit } : null,
    poissonsRatio: poisson.length >= 3 ? { points: poisson, unit: '' } : null,
    shearModulus: shear.length >= 3 ? { points: shear, unit } : null,
    stiffnessTensor: tensor,
  };
}

/**
 * Computes the lower convex hull segments for a binary phase diagram using Andrew's monotone chain.
 * Used as an optional client-side fallback when `BinaryPhaseDiagramData.hullSegments` is omitted.
 */
export function computeBinaryLowerConvexHull(
  points: readonly BinaryPhasePoint[],
): BinaryHullSegment[] {
  if (points.length < 2) return [];

  const sorted = [...points].sort((a, b) =>
    a.composition !== b.composition
      ? a.composition - b.composition
      : a.formationEnergy - b.formationEnergy,
  );

  // Deduplicate identical compositions keeping lowest formation energy
  const deduped: BinaryPhasePoint[] = [];
  for (const pt of sorted) {
    const prev = deduped[deduped.length - 1];
    if (prev && Math.abs(prev.composition - pt.composition) < 1e-9) {
      if (pt.formationEnergy < prev.formationEnergy) {
        deduped[deduped.length - 1] = pt;
      }
    } else {
      deduped.push(pt);
    }
  }

  if (deduped.length < 2) return [];

  const lower: BinaryPhasePoint[] = [];
  for (const pt of deduped) {
    while (lower.length >= 2) {
      const p1 = lower[lower.length - 2];
      const p2 = lower[lower.length - 1];
      const cross =
        (p2.composition - p1.composition) * (pt.formationEnergy - p1.formationEnergy) -
        (p2.formationEnergy - p1.formationEnergy) * (pt.composition - p1.composition);
      if (cross <= 1e-12) {
        lower.pop();
      } else {
        break;
      }
    }
    lower.push(pt);
  }

  const segments: BinaryHullSegment[] = [];
  for (let i = 0; i < lower.length - 1; i += 1) {
    const a = lower[i];
    const b = lower[i + 1];
    segments.push({
      startPointId: a.id,
      startX: a.composition,
      startEnergy: a.formationEnergy,
      endPointId: b.id,
      endX: b.composition,
      endEnergy: b.formationEnergy,
    });
  }
  return segments;
}
