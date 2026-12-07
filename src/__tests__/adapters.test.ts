import { describe, expect, it } from 'vite-plus/test';
import {
  adaptBandStructure,
  adaptDensityOfStates,
  adaptMechanicalPolar,
  adaptOpticalSpectrum,
  adaptPhaseDiagramPlot,
  adaptPhononDispersion,
  adaptPhononDos,
} from '../adapters';
import {
  validateBandStructureData,
  validateDensityOfStatesData,
  validateMechanicalPolarData,
  validateOpticalSpectrumData,
  validatePhaseDiagramData,
  validatePhononDispersionData,
  validatePhononDosData,
} from '../schemas';

describe('ml2ddb-cloud & pymatgen Data Adapters', () => {
  it('adapts pymatgen/ml2ddb-cloud spin-polarized band structure with source_file wrapper and seam breaks', () => {
    const raw = {
      source_file: 'band.json',
      data: {
        efermi: 2.0,
        distances: [0, 0.5, 1.0, 1.0, 1.5],
        branches: [
          { name: '\\Gamma-M', start_index: 0, end_index: 2 },
          { name: 'K-\\Gamma', start_index: 3, end_index: 4 },
        ],
        bands: {
          '1': [
            [1.2, 1.5, 1.8, 1.7, 1.4],
            [3.6, 3.8, 4.1, 4.0, 3.7],
          ],
          '-1': [[1.1, 1.4, 1.7, 1.6, 1.3]],
        },
      },
    };
    const adapted = adaptBandStructure(raw);
    expect(adapted).not.toBeNull();
    expect(validateBandStructureData(adapted).valid).toBe(true);
    expect(adapted?.spinPolarized).toBe(true);
    expect(adapted?.highSymmetryTicks?.map((t) => t.label)).toEqual(['Γ', 'M|K', 'Γ']);
    expect(adapted?.breakIndices).toEqual([3]);
    expect(adapted?.markers?.some((m) => m.kind === 'vbm')).toBe(true);
    expect(adapted?.markers?.some((m) => m.kind === 'cbm')).toBe(true);
  });

  it('adapts nested ml2ddb-cloud DOS { t: { total: { energies: { array }, densities } }, element }', () => {
    const raw = {
      efermi: 1.5,
      t: {
        total: {
          energies: { array: [0.5, 1.5, 2.5] },
          densities: {
            '1': { array: [1.0, 0.0, 1.5] },
            '-1': { array: [0.9, 0.0, 1.4] },
          },
        },
      },
      element: {
        Mo: {
          densities: {
            '1': { array: [0.6, 0.0, 0.8] },
            '-1': { array: [0.5, 0.0, 0.7] },
          },
        },
      },
    };
    const adapted = adaptDensityOfStates(raw);
    expect(adapted).not.toBeNull();
    expect(validateDensityOfStatesData(adapted).valid).toBe(true);
    expect(adapted?.energies).toEqual([-1, 0, 1]);
    expect(adapted?.spinPolarized).toBe(true);
    const spinDown = adapted?.series.find((s) => s.spin === 'down');
    expect(spinDown?.values[0]).toBeLessThan(0);
  });

  it('adapts raw un-remapped phonon dispersion (q-point major frequencies_thz) and phonon DOS', () => {
    const rawDisp = {
      source_file: 'phonon.json',
      data: {
        data: {
          distance: [0, 0.5, 1.0],
          frequencies_thz: [
            [0.0, 8.2],
            [2.1, 8.8],
            [3.5, 9.1],
          ],
        },
        kpath: {
          ticks: [
            { position: 0, label: '\\Gamma' },
            { position: 1, label: 'K' },
          ],
        },
      },
    };
    const adaptedDisp = adaptPhononDispersion(rawDisp);
    expect(adaptedDisp).not.toBeNull();
    expect(validatePhononDispersionData(adaptedDisp).valid).toBe(true);
    expect(adaptedDisp?.branches).toHaveLength(2);
    expect(adaptedDisp?.branches[0]?.values).toEqual([0, 2.1, 3.5]);

    const adaptedDos = adaptPhononDos({
      data: { frequency_thz: [0, 5, 10], total_dos: [0, 1.2, 0.4], pdos: { Mo: [0, 0.7, 0.2] } },
    });
    expect(adaptedDos).not.toBeNull();
    expect(validatePhononDosData(adaptedDos).valid).toBe(true);
  });

  it('adapts mechanical angular_response rows and 6x6 elastic_matrix with null cells', () => {
    const fromRows = adaptMechanicalPolar({
      angular_response: [
        { theta: 0, youngs_modulus: { value: 120, unit: 'N/m' }, poisson_ratio: { value: 0.25 } },
        { theta: 90, youngs_modulus: { value: 110, unit: 'N/m' }, poisson_ratio: { value: -0.1 } },
        { theta: 180, youngs_modulus: { value: 120, unit: 'N/m' }, poisson_ratio: { value: 0.25 } },
      ],
    });
    expect(fromRows).not.toBeNull();
    expect(validateMechanicalPolarData(fromRows).valid).toBe(true);

    const fromMatrix = adaptMechanicalPolar({
      elastic_matrix: [
        [150, 30, null, null, null, 0],
        [30, 150, null, null, null, 0],
        [null, null, null, null, null, null],
        [null, null, null, null, null, null],
        [null, null, null, null, null, null],
        [0, 0, null, null, null, 60],
      ],
    });
    expect(fromMatrix).not.toBeNull();
    expect(validateMechanicalPolarData(fromMatrix).valid).toBe(true);
    expect(fromMatrix?.youngsModulus?.points[0]?.value).toBeCloseTo(144, 4);
  });

  it('adapts ml2ddb-cloud optics_raw_csv with stringified numbers, null gaps, and energy_ev dialect', () => {
    const raw = {
      optics_raw_csv: {
        header: ['energy_ev', 'energy_nm', 'absorb_x', 'absorb_y', 'absorb_x_y_ratio'],
        rows: [
          ['1.5', null, '2.4', '1.2', '2.0'],
          ['2.0', '619.92', '5.0', '2.5', null],
        ],
      },
    };
    const adapted = adaptOpticalSpectrum(raw);
    expect(adapted).not.toBeNull();
    expect(validateOpticalSpectrumData(adapted).valid).toBe(true);
    expect(adapted?.points).toHaveLength(2);
    expect(adapted?.points[0]?.wavelengthNm).toBeCloseTo(1239.84193 / 1.5, 1);
    expect(adapted?.points[1]?.anisotropyRatio).toBeCloseTo(2.0, 5);
  });

  it('adapts both ml2ddb-cloud MaterialHullPlotView and camelCase PredictionHullView with unsorted segments', () => {
    const predictionHullResponse = {
      hullId: 'pred-1',
      plot: {
        system: ['Mo', 'S'],
        dimension: 2,
        x_axis_element: 'S',
        metastable_threshold_ev_per_atom: 0.05,
        formation_energy_unit: 'eV/atom',
        points: [
          {
            point_id: 'reference:Mo',
            formula: 'Mo',
            composition: { Mo: 1, S: 0 },
            x_axis_atomic_fraction: 0,
            formation_energy_per_atom: 0,
            energy_above_hull: 0,
            stable: true,
            element_reference: true,
            status: 'stable',
          },
          {
            point_id: 'struct-99',
            formula: 'MoS2',
            composition: { Mo: 1 / 3, S: 2 / 3 },
            x_axis_atomic_fraction: 2 / 3,
            formation_energy_per_atom: -0.9,
            energy_above_hull: 0,
            stable: true,
            status: 'stable',
          },
          {
            point_id: 'reference:S',
            formula: 'S',
            composition: { Mo: 0, S: 1 },
            x_axis_atomic_fraction: 1,
            formation_energy_per_atom: 0,
            energy_above_hull: 0,
            stable: true,
            element_reference: true,
            status: 'stable',
          },
        ],
        // Intentionally reversed order as returned by PredictionHullViewAssembler
        segments: [
          {
            start_point_id: 'struct-99',
            start_x: 2 / 3,
            start_energy_per_atom: -0.9,
            end_point_id: 'reference:S',
            end_x: 1,
            end_energy_per_atom: 0,
          },
          {
            start_point_id: 'reference:Mo',
            start_x: 0,
            start_energy_per_atom: 0,
            end_point_id: 'struct-99',
            end_x: 2 / 3,
            end_energy_per_atom: -0.9,
          },
        ],
      },
    };

    const adapted = adaptPhaseDiagramPlot(predictionHullResponse);
    expect(adapted).not.toBeNull();
    expect(adapted?.dimension).toBe(2);
    expect(validatePhaseDiagramData(adapted).valid).toBe(true);
    if (adapted?.dimension === 2) {
      expect(adapted.metastableThresholdMev).toBe(50);
      expect(adapted.hullSegments?.[0]?.startX).toBe(0);
      expect(adapted.hullSegments?.[1]?.endX).toBe(1);
    }
  });

  it('adapts ternary and quaternary MaterialHullPlotView payloads with nested analysis metadata and boundary_facets', () => {
    const ternaryRaw = {
      analysis: {
        chemical_system: { elements: ['Li', 'Fe', 'O'] },
        metastable_threshold_ev_per_atom: 0.04,
      },
      dimension: 3,
      points: [
        {
          point_id: 'ref:Li',
          formula: 'Li',
          composition: { Li: 1, Fe: 0, O: 0 },
          formation_energy_per_atom: 0,
          energy_above_hull: 0,
          stable: true,
        },
        {
          point_id: 'ref:Fe',
          formula: 'Fe',
          composition: { Li: 0, Fe: 1, O: 0 },
          formation_energy_per_atom: 0,
          energy_above_hull: 0,
          stable: true,
        },
        {
          point_id: 'ref:O',
          formula: 'O',
          composition: { Li: 0, Fe: 0, O: 1 },
          formation_energy_per_atom: 0,
          energy_above_hull: 0,
          stable: true,
        },
        {
          point_id: 'mat-1',
          material_id: 'mp-1',
          formula: 'LiFeO2',
          composition: { Li: 0.25, Fe: 0.25, O: 0.5 },
          formation_energy_per_atom: -1.4,
          energy_above_hull: 0.02,
        },
      ],
      facets: [{ point_ids: ['ref:Li', 'ref:Fe', 'ref:O'] }],
    };

    const adaptedTernary = adaptPhaseDiagramPlot(ternaryRaw);
    expect(adaptedTernary?.dimension).toBe(3);
    expect(validatePhaseDiagramData(adaptedTernary).valid).toBe(true);
    if (adaptedTernary?.dimension === 3) {
      expect(adaptedTernary.metastableThresholdMev).toBe(40);
      expect(adaptedTernary.points[3]?.status).toBe('metastable');
      expect(adaptedTernary.points[3]?.materialId).toBe('mp-1');
      expect(adaptedTernary.hullFacets).toHaveLength(1);
    }

    const quaternaryRaw = {
      system: ['Li', 'Mn', 'Ni', 'O'],
      dimension: 4,
      points: [
        {
          point_id: 'a',
          formula: 'Li',
          fractions: [1, 0, 0, 0],
          formation_energy_per_atom: 0,
          energy_above_hull: 0,
          stable: true,
        },
        {
          point_id: 'b',
          formula: 'Mn',
          fractions: [0, 1, 0, 0],
          formation_energy_per_atom: 0,
          energy_above_hull: 0,
          stable: true,
        },
        {
          point_id: 'c',
          formula: 'Ni',
          fractions: [0, 0, 1, 0],
          formation_energy_per_atom: 0,
          energy_above_hull: 0,
          stable: true,
        },
        {
          point_id: 'd',
          formula: 'O',
          fractions: [0, 0, 0, 1],
          formation_energy_per_atom: 0,
          energy_above_hull: 0,
          stable: true,
        },
      ],
      cells: [{ point_ids: ['a', 'b', 'c', 'd'] }],
      boundary_facets: [{ point_ids: ['a', 'b', 'c'] }],
    };

    const adaptedQuat = adaptPhaseDiagramPlot(quaternaryRaw);
    expect(adaptedQuat?.dimension).toBe(4);
    expect(validatePhaseDiagramData(adaptedQuat).valid).toBe(true);
    if (adaptedQuat?.dimension === 4) {
      expect(adaptedQuat.hullCells).toHaveLength(1);
      expect(adaptedQuat.boundaryFacets).toHaveLength(1);
    }
  });
});
