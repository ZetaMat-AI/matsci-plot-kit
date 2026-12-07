import type { BandDosData } from '../schemas/electronic';
import type { MechanicalPolarData } from '../schemas/mechanical';
import type { OpticalSpectrumData } from '../schemas/optical';
import type {
  BinaryPhaseDiagramData,
  QuaternaryPhaseDiagramData,
  TernaryPhaseDiagramData,
} from '../schemas/phaseDiagram';
import type { PhononBandDosData } from '../schemas/phonon';

const K_DISTANCES = Array.from({ length: 41 }, (_, i) => Number((i * 0.05).toFixed(3)));

export const SAMPLE_ELECTRONIC_DATA: BandDosData = {
  band: {
    kDistances: K_DISTANCES,
    highSymmetryTicks: [
      { position: 0, label: 'Γ' },
      { position: 0.75, label: 'M' },
      { position: 1.3, label: 'K' },
      { position: 2.0, label: 'Γ' },
    ],
    series: [
      {
        id: 'valence-1',
        spin: 'up',
        values: K_DISTANCES.map((k) => Number((-0.45 - 0.85 * Math.cos(k * Math.PI)).toFixed(4))),
      },
      {
        id: 'conduction-1',
        spin: 'up',
        values: K_DISTANCES.map((k) =>
          Number((1.75 + 0.65 * Math.sin(k * Math.PI * 0.7)).toFixed(4)),
        ),
      },
    ],
    markers: [
      { x: 1.0, y: 0.0, kind: 'vbm', label: 'VBM' },
      { x: 1.3, y: 1.78, kind: 'cbm', label: 'CBM' },
    ],
    fermiEnergy: 0,
    bandGap: 1.78,
    spinPolarized: false,
    energyUnit: 'eV',
  },
  dos: {
    energies: Array.from({ length: 41 }, (_, i) => Number((-3 + i * 0.2).toFixed(2))),
    series: [
      {
        id: 'total',
        label: 'Total DOS',
        isTotal: true,
        values: Array.from({ length: 41 }, (_, i) => {
          const e = -3 + i * 0.2;
          if (e > 0.05 && e < 1.7) return 0;
          return Number(
            (
              1.2 +
              Math.exp(-Math.pow(e + 1.1, 2)) * 2.4 +
              Math.exp(-Math.pow(e - 2.6, 2)) * 1.9
            ).toFixed(4),
          );
        }),
      },
      {
        id: 'Mo',
        label: 'Mo',
        values: Array.from({ length: 41 }, (_, i) => {
          const e = -3 + i * 0.2;
          if (e > 0.05 && e < 1.7) return 0;
          return Number((0.7 + Math.exp(-Math.pow(e + 1.1, 2)) * 1.4).toFixed(4));
        }),
      },
    ],
    fermiEnergy: 0,
    energyUnit: 'eV',
  },
};

export const SAMPLE_PHONON_DATA: PhononBandDosData = {
  dispersion: {
    qDistances: K_DISTANCES,
    highSymmetryTicks: [
      { position: 0, label: 'Γ' },
      { position: 0.75, label: 'M' },
      { position: 1.3, label: 'K' },
      { position: 2.0, label: 'Γ' },
    ],
    branches: [
      {
        id: 'acoustic-za',
        values: K_DISTANCES.map((q) =>
          Number((3.8 * Math.abs(Math.sin((q / 2) * Math.PI))).toFixed(4)),
        ),
      },
      {
        id: 'optical-1',
        values: K_DISTANCES.map((q) => Number((11.2 + 0.9 * Math.cos(q * Math.PI)).toFixed(4))),
      },
    ],
    unit: 'THz',
  },
  dos: {
    frequencies: Array.from({ length: 31 }, (_, i) => Number((i * 0.5).toFixed(2))),
    series: [
      {
        id: 'total',
        label: 'Total DOS',
        isTotal: true,
        values: Array.from({ length: 31 }, (_, i) => {
          const f = i * 0.5;
          return Number(
            (
              Math.exp(-Math.pow((f - 4.2) / 1.8, 2)) * 1.8 +
              Math.exp(-Math.pow((f - 11.4) / 1.1, 2)) * 2.6
            ).toFixed(4),
          );
        }),
      },
    ],
    unit: 'THz',
  },
};

const POLAR_ANGLES = Array.from({ length: 73 }, (_, i) => i * 5);

export const SAMPLE_MECHANICAL_DATA: MechanicalPolarData = {
  youngsModulus: {
    unit: 'N/m',
    points: POLAR_ANGLES.map((angleDeg) => {
      const rad = (angleDeg * Math.PI) / 180;
      return {
        angleDeg,
        value: Number((128 + 22 * Math.cos(2 * rad) + 8 * Math.cos(4 * rad)).toFixed(3)),
      };
    }),
  },
  poissonsRatio: {
    unit: '',
    points: POLAR_ANGLES.map((angleDeg) => {
      const rad = (angleDeg * Math.PI) / 180;
      return {
        angleDeg,
        value: Number((0.18 - 0.26 * Math.cos(4 * rad)).toFixed(4)),
      };
    }),
  },
  shearModulus: {
    unit: 'N/m',
    points: POLAR_ANGLES.map((angleDeg) => {
      const rad = (angleDeg * Math.PI) / 180;
      return {
        angleDeg,
        value: Number((54 - 9 * Math.cos(4 * rad)).toFixed(3)),
      };
    }),
  },
  stiffnessTensor: {
    c11: 158.4,
    c12: 34.2,
    c22: 118.9,
    c66: 46.8,
    unit: 'N/m',
  },
};

export const SAMPLE_OPTICAL_DATA: OpticalSpectrumData = {
  points: Array.from({ length: 40 }, (_, i) => {
    const energyEv = Number((0.5 + i * 0.2).toFixed(2));
    const absorbX = Number(
      (Math.exp(-Math.pow((energyEv - 2.4) / 0.8, 2)) * 12.4 + 0.4).toFixed(4),
    );
    const absorbY = Number(
      (Math.exp(-Math.pow((energyEv - 3.1) / 0.9, 2)) * 9.8 + 0.35).toFixed(4),
    );
    return {
      energyEv,
      wavelengthNm: Number((1239.84193 / energyEv).toFixed(2)),
      absorbX,
      absorbY,
      anisotropyRatio: Number((absorbX / absorbY).toFixed(4)),
    };
  }),
  energyUnit: 'eV',
  wavelengthUnit: 'nm',
};

export const SAMPLE_BINARY_PHASE_DATA: BinaryPhaseDiagramData = {
  dimension: 2,
  elements: ['Mo', 'S'],
  xAxisElement: 'S',
  metastableThresholdMev: 50,
  energyUnit: 'eV/atom',
  points: [
    {
      id: 'ref-Mo',
      formula: 'Mo',
      composition: 0,
      formationEnergy: 0,
      energyAboveHull: 0,
      status: 'stable',
      elementReference: true,
      hullVertex: true,
    },
    {
      id: 'mat-MoS2-2H',
      materialId: 'ml2d-0001',
      formula: 'MoS2',
      composition: 0.6667,
      formationEnergy: -0.92,
      energyAboveHull: 0,
      status: 'stable',
      spaceGroup: 'P-6m2',
      hullVertex: true,
    },
    {
      id: 'mat-MoS2-1T',
      materialId: 'ml2d-0002',
      formula: 'MoS2',
      composition: 0.6667,
      formationEnergy: -0.89,
      energyAboveHull: 0.03,
      status: 'metastable',
      spaceGroup: 'P-3m1',
    },
    {
      id: 'mat-MoS-unstable',
      materialId: 'ml2d-0003',
      formula: 'MoS',
      composition: 0.5,
      formationEnergy: -0.52,
      energyAboveHull: 0.17,
      status: 'other',
      spaceGroup: 'P4/nmm',
    },
    {
      id: 'ref-S',
      formula: 'S',
      composition: 1,
      formationEnergy: 0,
      energyAboveHull: 0,
      status: 'stable',
      elementReference: true,
      hullVertex: true,
    },
  ],
  hullSegments: [
    {
      startPointId: 'ref-Mo',
      startX: 0,
      startEnergy: 0,
      endPointId: 'mat-MoS2-2H',
      endX: 0.6667,
      endEnergy: -0.92,
    },
    {
      startPointId: 'mat-MoS2-2H',
      startX: 0.6667,
      startEnergy: -0.92,
      endPointId: 'ref-S',
      endX: 1,
      endEnergy: 0,
    },
  ],
};

export const SAMPLE_TERNARY_PHASE_DATA: TernaryPhaseDiagramData = {
  dimension: 3,
  elements: ['Mo', 'S', 'Se'],
  metastableThresholdMev: 50,
  energyUnit: 'eV/atom',
  points: [
    {
      id: 'ref-Mo',
      formula: 'Mo',
      fractions: [1, 0, 0],
      formationEnergy: 0,
      energyAboveHull: 0,
      status: 'stable',
      elementReference: true,
      hullVertex: true,
    },
    {
      id: 'ref-S',
      formula: 'S',
      fractions: [0, 1, 0],
      formationEnergy: 0,
      energyAboveHull: 0,
      status: 'stable',
      elementReference: true,
      hullVertex: true,
    },
    {
      id: 'ref-Se',
      formula: 'Se',
      fractions: [0, 0, 1],
      formationEnergy: 0,
      energyAboveHull: 0,
      status: 'stable',
      elementReference: true,
      hullVertex: true,
    },
    {
      id: 'mat-MoSSe',
      materialId: 'ml2d-0101',
      formula: 'MoSSe',
      fractions: [1 / 3, 1 / 3, 1 / 3],
      formationEnergy: -0.84,
      energyAboveHull: 0,
      status: 'stable',
      hullVertex: true,
    },
    {
      id: 'mat-MoSSe-meta',
      materialId: 'ml2d-0102',
      formula: 'MoSSe',
      fractions: [1 / 3, 1 / 3, 1 / 3],
      formationEnergy: -0.81,
      energyAboveHull: 0.03,
      status: 'metastable',
    },
  ],
  hullFacets: [
    { pointIds: ['ref-Mo', 'ref-S', 'mat-MoSSe'] },
    { pointIds: ['ref-Mo', 'ref-Se', 'mat-MoSSe'] },
    { pointIds: ['ref-S', 'ref-Se', 'mat-MoSSe'] },
  ],
};

export const SAMPLE_QUATERNARY_PHASE_DATA: QuaternaryPhaseDiagramData = {
  dimension: 4,
  elements: ['Li', 'Co', 'Ni', 'O'],
  metastableThresholdMev: 50,
  energyUnit: 'eV/atom',
  points: [
    {
      id: 'ref-Li',
      formula: 'Li',
      fractions: [1, 0, 0, 0],
      formationEnergy: 0,
      energyAboveHull: 0,
      status: 'stable',
      elementReference: true,
      hullVertex: true,
    },
    {
      id: 'ref-Co',
      formula: 'Co',
      fractions: [0, 1, 0, 0],
      formationEnergy: 0,
      energyAboveHull: 0,
      status: 'stable',
      elementReference: true,
      hullVertex: true,
    },
    {
      id: 'ref-Ni',
      formula: 'Ni',
      fractions: [0, 0, 1, 0],
      formationEnergy: 0,
      energyAboveHull: 0,
      status: 'stable',
      elementReference: true,
      hullVertex: true,
    },
    {
      id: 'ref-O',
      formula: 'O',
      fractions: [0, 0, 0, 1],
      formationEnergy: 0,
      energyAboveHull: 0,
      status: 'stable',
      elementReference: true,
      hullVertex: true,
    },
    {
      id: 'mat-LiCoNiO4',
      materialId: 'ml2d-0201',
      formula: 'LiCoNiO4',
      fractions: [0.25, 0.25, 0.25, 0.25],
      formationEnergy: -1.42,
      energyAboveHull: 0,
      status: 'stable',
      hullVertex: true,
    },
  ],
  hullCells: [
    { pointIds: ['ref-Li', 'ref-Co', 'ref-Ni', 'mat-LiCoNiO4'] },
    { pointIds: ['ref-Li', 'ref-Co', 'ref-O', 'mat-LiCoNiO4'] },
    { pointIds: ['ref-Li', 'ref-Ni', 'ref-O', 'mat-LiCoNiO4'] },
    { pointIds: ['ref-Co', 'ref-Ni', 'ref-O', 'mat-LiCoNiO4'] },
  ],
  boundaryFacets: [
    { pointIds: ['ref-Co', 'ref-Li', 'ref-Ni'] },
    { pointIds: ['ref-Co', 'ref-Li', 'ref-O'] },
    { pointIds: ['ref-Li', 'ref-Ni', 'ref-O'] },
    { pointIds: ['ref-Co', 'ref-Ni', 'ref-O'] },
  ],
};

export {
  ML2DDB_BINARY_PHASE_DATA,
  ML2DDB_QUATERNARY_PHASE_DATA,
  ML2DDB_TERNARY_PHASE_DATA,
} from './ml2ddbPhaseFixtures';
