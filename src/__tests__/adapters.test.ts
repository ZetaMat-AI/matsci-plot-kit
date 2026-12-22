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

  it('computes exact reciprocal-space arc lengths (Å⁻¹), merges duplicate junctions, and formats crystallographic symbols', () => {
    const a = 3.18;
    const c = 20.0;
    const directHex = [
      [a, 0, 0],
      [-a / 2, (a * Math.sqrt(3)) / 2, 0],
      [0, 0, c],
    ];
    const interp = (p0: number[], p1: number[], t: number) => [
      p0[0] + (p1[0] - p0[0]) * t,
      p0[1] + (p1[1] - p0[1]) * t,
      p0[2] + (p1[2] - p0[2]) * t,
    ];
    const G = [0, 0, 0];
    const M = [0.5, 0, 0];
    const K = [1 / 3, 1 / 3, 0];
    const kpoints: number[][] = [];
    const band0: number[] = [];
    const band1: number[] = [];
    const noisyHighBand: number[] = [];
    for (let i = 0; i < 10; i += 1) {
      kpoints.push(interp(G, M, i / 9));
      band0.push(-1.2);
      band1.push(1.2);
      noisyHighBand.push(8.4);
    }
    for (let i = 0; i < 10; i += 1) {
      kpoints.push(interp(M, K, i / 9));
      band0.push(-1.0);
      band1.push(1.0);
      // Unconverged high-energy unoccupied band differs by 0.45 eV at identical M junction!
      noisyHighBand.push(i === 0 ? 8.85 : 8.4);
    }
    for (let i = 0; i < 10; i += 1) {
      kpoints.push(interp(K, G, i / 9));
      band0.push(-1.1);
      band1.push(1.1);
      noisyHighBand.push(8.4);
    }

    const adapted = adaptBandStructure({
      efermi: 0,
      kpoints,
      structure: { lattice: { matrix: directHex } },
      labels_dict: { Gamma: G, M, K },
      bands: [band0, band1, noisyHighBand],
    });
    expect(adapted).not.toBeNull();
    expect(validateBandStructureData(adapted).valid).toBe(true);
    expect(adapted?.kDistances).toHaveLength(28);
    expect(adapted?.breakIndices).toBeUndefined();
    expect(adapted?.highSymmetryTicks?.map((t) => t.label)).toEqual(['Γ', 'M', 'K', 'Γ']);
    const ticks = adapted!.highSymmetryTicks!;
    const gm = ticks[1].position - ticks[0].position;
    const mk = ticks[2].position - ticks[1].position;
    const kg = ticks[3].position - ticks[2].position;
    expect(gm / kg).toBeCloseTo(Math.sqrt(3) / 2, 5);
    expect(mk / kg).toBeCloseTo(0.5, 5);
    expect(kg).toBeCloseTo((4 * Math.PI) / (3 * a), 5);
  });

  it('protects dense k-meshes, prefers kpoints+labels_dict over stale 3D branches, and supports crystallographic subscripts', () => {
    const K = [1 / 3, 1 / 3, 0];
    const dense = adaptBandStructure(
      {
        efermi: 0,
        kpoints: [
          [0, 0, 0],
          [K[0] - 5e-5, K[1] - 5e-5, 0],
          [K[0], K[1], 0],
          [K[0] + 5e-5, K[1] + 5e-5, 0],
          [0.5, -0.5, 0],
        ],
        lattice_rec: {
          matrix: [
            [2, 0, 0],
            [0, 2, 0],
            [0, 0, 0.2],
          ],
        },
        labels_dict: { '\\Sigma0': [0, 0, 0], K_1: K, V2: [0.5, -0.5, 0] },
        branches: [{ start_index: 0, end_index: 4, name: '\\Gamma-Z' }],
        bands: [
          [-2, -0.02, 0, -0.02, -1.5],
          [2, 0.02, 0, 0.02, 1.5],
        ],
      },
      { bandGap: 0 },
    );
    expect(dense).not.toBeNull();
    expect(dense?.kDistances).toHaveLength(5);
    expect(dense?.breakIndices).toBeUndefined();
    expect(dense?.markers).toBeUndefined();
    expect(dense?.highSymmetryTicks?.map((t) => t.label)).toEqual(['Σ₀', 'K₁', 'V₂']);
    expect(dense?.highSymmetryTicks?.[1]?.position).toBe(dense?.kDistances[2]);
  });

  it('resolves explicit DFT VBM/CBM (including VBM > Ef, 2D band_index projection, off-path guard, and exact zero-gap suppression)', () => {
    // 1. VBM slightly above efermi (+0.02 eV)
    const shifted = adaptBandStructure({
      efermi: 0,
      kpoints: [
        [0, 0, 0],
        [0.25, 0, 0],
        [0.5, 0, 0],
      ],
      labels_dict: { '\\Gamma': [0, 0, 0], M: [0.5, 0, 0] },
      vbm: { energy: 0.02, kpoint_index: [0], band_index: { '1': [0] } },
      cbm: { energy: 1.12, kpoint_index: [2], band_index: { '1': [1] } },
      band_gap: { energy: 1.1 },
      is_metal: false,
      bands: {
        '1': [
          [0.02, -0.3, -0.6],
          [1.6, 1.3, 1.12],
        ],
      },
    });
    expect(shifted?.markers).toEqual([
      { x: 0, y: 0.02, kind: 'vbm', label: 'VBM' },
      { x: 2, y: 1.12, kind: 'cbm', label: 'CBM' },
    ]);

    // 2. 2D-truncated kpoint_index: VBM projected via band_index (0 meV diff) vs CBM off-path (420 meV diff)
    const truncated = adaptBandStructure({
      efermi: 0,
      kpoints: [
        [0, 0, 0],
        [0.25, 0, 0],
        [0.5, 0, 0],
      ],
      labels_dict: { '\\Gamma': [0, 0, 0], M: [0.5, 0, 0] },
      vbm: { energy: -0.5, kpoint_index: [120], band_index: { '1': [0] } },
      cbm: { energy: 0.5, kpoint_index: [76], band_index: { '1': [1] } },
      band_gap: { energy: 1.0 },
      is_metal: false,
      bands: {
        '1': [
          [-0.5, -0.8, -1.0],
          [1.2, 1.0, 0.92],
        ],
      },
    });
    expect(truncated?.markers).toEqual([{ x: 0, y: -0.5, kind: 'vbm', label: 'VBM' }]);

    // 3. Exact zero band gap suppresses VBM/CBM while small positive gap (0.005 eV) keeps them
    const zeroGap = adaptBandStructure(
      {
        efermi: 0,
        kpoints: [
          [0, 0, 0],
          [0.5, 0, 0],
        ],
        bands: [
          [-0.2, -0.01],
          [0.2, 0.01],
        ],
      },
      { bandGap: 0 },
    );
    expect(zeroGap?.markers).toBeUndefined();
    expect(zeroGap?.bandGap).toBe(0);

    const narrowGap = adaptBandStructure(
      {
        efermi: 0,
        kpoints: [
          [0, 0, 0],
          [0.5, 0, 0],
        ],
        bands: [
          [-0.2, 0.0],
          [0.2, 0.005],
        ],
      },
      { bandGap: 0.005 },
    );
    expect(narrowGap?.markers?.map((m) => m.kind)).toEqual(['vbm', 'cbm']);
  });

  it('adapts phonon qpoints topology: merges duplicate M/K, breaks X|Y q-jumps and polar LO-TO splitting, and reconstructs empty x: []', () => {
    // 1. Real ml2ddb-cloud tick_positions/tick_labels + duplicate M junction + empty x reconstruction
    const rawWithEmptyX = {
      frequencies: [
        [0, 10],
        [2, 10.5],
        [4, 11],
        [4, 11],
        [3, 10.8],
        [0, 10],
      ],
      x: [],
      qpoints: [
        [0, 0, 0],
        [0.25, 0, 0],
        [0.5, 0, 0],
        [0.5, 0, 0],
        [0.25, 0, 0],
        [0, 0, 0],
      ],
      frequency_unit: 'THz',
      metadata: {
        reciprocal_lattice: [
          [0.4, 0, 0],
          [0, 0.4, 0],
          [0, 0, 0.05],
        ],
        segment_nqpoint: [3, 3],
      },
      kpath: {
        segments: [
          ['$\\Gamma$', 'M', 3],
          ['M', '$\\Gamma$', 3],
        ],
      },
    };
    const adaptedEmptyX = adaptPhononDispersion(rawWithEmptyX);
    expect(adaptedEmptyX).not.toBeNull();
    expect(validatePhononDispersionData(adaptedEmptyX).valid).toBe(true);
    expect(adaptedEmptyX?.qDistances).toHaveLength(5);
    expect(adaptedEmptyX?.breakIndices).toBeUndefined();
    expect(adaptedEmptyX?.highSymmetryTicks?.map((t) => t.label)).toEqual(['Γ', 'M', 'Γ']);
    expect(adaptedEmptyX?.highSymmetryTicks?.[1]?.position).toBeCloseTo(0.2, 6);
    expect(adaptedEmptyX?.highSymmetryTicks?.[2]?.position).toBeCloseTo(0.4, 6);

    // 2. Discontinuous X|Y q-jump MUST break even if frequencies accidentally coincide
    const xyJump = adaptPhononDispersion({
      x: [0, 0.25, 0.5, 0.5, 0.75, 1.0],
      qpoints: [
        [0, 0, 0],
        [0.25, 0, 0],
        [0.5, 0, 0],
        [0, 0.5, 0],
        [0, 0.25, 0],
        [0, 0, 0],
      ],
      frequencies: [[0, 2, 4, 4, 2, 0]],
      kpath: {
        tick_positions: [0, 0.5, 0.5, 1.0],
        tick_labels: ['Gamma', 'X', 'Y', 'Gamma'],
      },
    });
    expect(xyJump?.qDistances).toHaveLength(6);
    expect(xyJump?.breakIndices).toEqual([3]);
    expect(xyJump?.highSymmetryTicks?.map((t) => t.label)).toEqual(['Γ', 'X|Y', 'Γ']);

    // 3. Polar LO-TO (NAC) splitting at Γ breaks identically in THz and cm-1
    const lotoThz = adaptPhononDispersion({
      x: [0, 0.5, 1.0, 1.0, 1.5, 2.0],
      qpoints: [
        [0.5, 0, 0],
        [0.25, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
        [1 / 6, 1 / 6, 0],
        [1 / 3, 1 / 3, 0],
      ],
      frequencies: [
        [3.0, 1.5, 0.0, 0.0, 1.6, 3.2],
        [10.0, 10.6, 11.2, 12.5, 11.8, 10.5],
      ],
      kpath: { tick_positions: [0, 1.0, 2.0], tick_labels: ['M', '\\Gamma', 'K'] },
    });
    const lotoCm = adaptPhononDispersion({
      x: [0, 0.5, 1.0, 1.0, 1.5, 2.0],
      qpoints: [
        [0.5, 0, 0],
        [0.25, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
        [1 / 6, 1 / 6, 0],
        [1 / 3, 1 / 3, 0],
      ],
      frequencies: [
        [3.0, 1.5, 0.0, 0.0, 1.6, 3.2].map((v) => v * 33.3564095198152),
        [10.0, 10.6, 11.2, 12.5, 11.8, 10.5].map((v) => v * 33.3564095198152),
      ],
      frequency_unit: 'cm-1',
      kpath: { tick_positions: [0, 1.0, 2.0], tick_labels: ['M', '\\Gamma', 'K'] },
    });
    expect(lotoThz?.qDistances).toHaveLength(6);
    expect(lotoThz?.breakIndices).toEqual([3]);
    expect(lotoCm?.qDistances).toHaveLength(6);
    expect(lotoCm?.breakIndices).toEqual([3]);
  });
});
