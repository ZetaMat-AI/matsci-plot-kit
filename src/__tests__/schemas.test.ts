import { describe, expect, it } from 'vite-plus/test';
import {
  computeBinaryLowerConvexHull,
  deriveMechanicalPolarFromStiffness2D,
  energyEvToWavelengthNm,
} from '../adapters';
import {
  SAMPLE_BINARY_PHASE_DATA,
  SAMPLE_ELECTRONIC_DATA,
  SAMPLE_MECHANICAL_DATA,
  SAMPLE_OPTICAL_DATA,
  SAMPLE_PHONON_DATA,
  SAMPLE_QUATERNARY_PHASE_DATA,
  SAMPLE_TERNARY_PHASE_DATA,
} from '../demo/fixtures';
import {
  buildAllJsonSchemas,
  validateBandStructureData,
  validateDensityOfStatesData,
  validateMechanicalPolarData,
  validateOpticalSpectrumData,
  validatePhaseDiagramData,
  validatePhononDispersionData,
  validatePhononDosData,
} from '../schemas';

describe('Canonical Data Schemas & Adapters', () => {
  it('validates all canonical offline fixtures cleanly', () => {
    expect(validateBandStructureData(SAMPLE_ELECTRONIC_DATA.band).valid).toBe(true);
    expect(validateDensityOfStatesData(SAMPLE_ELECTRONIC_DATA.dos).valid).toBe(true);
    expect(validatePhononDispersionData(SAMPLE_PHONON_DATA.dispersion).valid).toBe(true);
    expect(validatePhononDosData(SAMPLE_PHONON_DATA.dos).valid).toBe(true);
    expect(validateMechanicalPolarData(SAMPLE_MECHANICAL_DATA).valid).toBe(true);
    expect(validateOpticalSpectrumData(SAMPLE_OPTICAL_DATA).valid).toBe(true);
    expect(validatePhaseDiagramData(SAMPLE_BINARY_PHASE_DATA).valid).toBe(true);
    expect(validatePhaseDiagramData(SAMPLE_TERNARY_PHASE_DATA).valid).toBe(true);
    expect(validatePhaseDiagramData(SAMPLE_QUATERNARY_PHASE_DATA).valid).toBe(true);
  });

  it('reports actionable validation issues on malformed payloads', () => {
    const bandRes = validateBandStructureData({
      kDistances: [0, 1],
      series: [{ id: 'b0', values: [1, 2, 3] }],
    });
    expect(bandRes.valid).toBe(false);
    expect(bandRes.issues[0]?.path).toBe('series[0].values');

    const phaseRes = validatePhaseDiagramData({
      dimension: 3,
      elements: ['Mo', 'S'],
      points: [],
      hullFacets: [],
    });
    expect(phaseRes.valid).toBe(false);
    expect(phaseRes.issues.some((issue) => issue.path === 'elements')).toBe(true);
  });

  it('emits JSON Schema Draft 2020-12 definitions for all 5 chart domains', () => {
    const { domains, bundle } = buildAllJsonSchemas();
    expect(Object.keys(domains)).toEqual([
      'electronic',
      'phonon',
      'mechanical',
      'optical',
      'phase-diagram',
    ]);
    expect(bundle.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
    for (const schema of Object.values(domains)) {
      expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
      expect(schema.$defs).toBeDefined();
    }
  });

  it('derives directional 2D mechanical polar curves from stiffness matrix C_ij', () => {
    const derived = deriveMechanicalPolarFromStiffness2D({
      c11: 150,
      c12: 30,
      c22: 150,
      c66: 60,
    });
    expect(validateMechanicalPolarData(derived).valid).toBe(true);
    expect(derived.youngsModulus?.points.length).toBe(73);
    // Isotropic check: E(0) = C11 - C12^2 / C22 = 150 - 900/150 = 144 N/m
    expect(derived.youngsModulus?.points[0]?.value).toBeCloseTo(144, 5);
    expect(derived.poissonsRatio?.points[0]?.value).toBeCloseTo(0.2, 5);
    expect(derived.shearModulus?.points[0]?.value).toBeCloseTo(60, 5);
  });

  it('computes binary lower convex hull via monotone chain fallback', () => {
    const segments = computeBinaryLowerConvexHull(SAMPLE_BINARY_PHASE_DATA.points);
    expect(segments).toHaveLength(2);
    expect(segments[0]?.startPointId).toBe('ref-Mo');
    expect(segments[0]?.endPointId).toBe('mat-MoS2-2H');
    expect(segments[1]?.endPointId).toBe('ref-S');
  });

  it('converts photon energy eV to wavelength nm safely', () => {
    expect(energyEvToWavelengthNm(2.0)).toBeCloseTo(619.920965, 4);
    expect(energyEvToWavelengthNm(0)).toBeNull();
    expect(energyEvToWavelengthNm(-1)).toBeNull();
  });
});
