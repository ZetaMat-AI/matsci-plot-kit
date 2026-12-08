const SCHEMA_DRAFT = 'https://json-schema.org/draft/2020-12/schema';
const DEFAULT_BASE_URL = 'https://zetamat-ai.github.io/matsci-plot-kit/schemas';

export type SchemaDomainKey = 'electronic' | 'phonon' | 'mechanical' | 'optical' | 'phase-diagram';

export function buildElectronicJsonSchema(baseUrl = DEFAULT_BASE_URL): Record<string, unknown> {
  return {
    $schema: SCHEMA_DRAFT,
    $id: `${baseUrl}/electronic.schema.json`,
    title: 'MatSci Plot Kit — Electronic Band Structure & DOS Schema',
    type: 'object',
    properties: {
      band: { $ref: '#/$defs/BandStructureData' },
      dos: { $ref: '#/$defs/DensityOfStatesData' },
    },
    $defs: {
      HighSymmetryTick: {
        type: 'object',
        required: ['position', 'label'],
        properties: {
          position: { type: 'number' },
          label: { type: 'string' },
        },
      },
      BandSeries: {
        type: 'object',
        required: ['id', 'values'],
        properties: {
          id: { type: 'string', minLength: 1 },
          values: { type: 'array', items: { type: ['number', 'null'] } },
          spin: { enum: ['up', 'down', null] },
          socGroup: { enum: ['bandA', 'bandB', null] },
          label: { type: 'string' },
          color: { type: 'string' },
        },
      },
      BandEdgeMarker: {
        type: 'object',
        required: ['x', 'y', 'kind'],
        properties: {
          x: { type: 'number' },
          y: { type: 'number' },
          kind: { enum: ['vbm', 'cbm', 'custom'] },
          label: { type: 'string' },
        },
      },
      BandStructureData: {
        type: 'object',
        required: ['kDistances', 'series'],
        properties: {
          kDistances: { type: 'array', minItems: 1, items: { type: 'number' } },
          series: { type: 'array', minItems: 1, items: { $ref: '#/$defs/BandSeries' } },
          highSymmetryTicks: { type: 'array', items: { $ref: '#/$defs/HighSymmetryTick' } },
          breakIndices: { type: 'array', items: { type: 'integer', minimum: 0 } },
          markers: { type: 'array', items: { $ref: '#/$defs/BandEdgeMarker' } },
          fermiEnergy: { type: 'number' },
          bandGap: { type: ['number', 'null'] },
          spinPolarized: { type: 'boolean' },
          socSplit: { type: 'boolean' },
          energyUnit: { const: 'eV' },
        },
      },
      DosSeries: {
        type: 'object',
        required: ['id', 'values'],
        properties: {
          id: { type: 'string', minLength: 1 },
          label: { type: 'string' },
          values: { type: 'array', items: { type: ['number', 'null'] } },
          spin: { enum: ['up', 'down', null] },
          isTotal: { type: 'boolean' },
          color: { type: 'string' },
          fillColor: { type: 'string' },
        },
      },
      DensityOfStatesData: {
        type: 'object',
        required: ['energies', 'series'],
        properties: {
          energies: { type: 'array', minItems: 1, items: { type: 'number' } },
          series: { type: 'array', minItems: 1, items: { $ref: '#/$defs/DosSeries' } },
          fermiEnergy: { type: 'number' },
          spinPolarized: { type: 'boolean' },
          energyUnit: { const: 'eV' },
          densityUnit: { type: 'string' },
        },
      },
    },
  };
}

export function buildPhononJsonSchema(baseUrl = DEFAULT_BASE_URL): Record<string, unknown> {
  return {
    $schema: SCHEMA_DRAFT,
    $id: `${baseUrl}/phonon.schema.json`,
    title: 'MatSci Plot Kit — Phonon Dispersion & DOS Schema',
    type: 'object',
    properties: {
      dispersion: { $ref: '#/$defs/PhononDispersionData' },
      dos: { $ref: '#/$defs/PhononDosData' },
    },
    $defs: {
      HighSymmetryTick: {
        type: 'object',
        required: ['position', 'label'],
        properties: {
          position: { type: 'number' },
          label: { type: 'string' },
        },
      },
      PhononFrequencyUnit: {
        type: 'string',
        enum: ['THz', 'cm-1'],
      },
      PhononBranchSeries: {
        type: 'object',
        required: ['id', 'values'],
        properties: {
          id: { type: 'string', minLength: 1 },
          values: { type: 'array', items: { type: ['number', 'null'] } },
          label: { type: 'string' },
          color: { type: 'string' },
        },
      },
      PhononDispersionData: {
        type: 'object',
        required: ['qDistances', 'branches', 'unit'],
        properties: {
          qDistances: { type: 'array', minItems: 1, items: { type: 'number' } },
          branches: { type: 'array', minItems: 1, items: { $ref: '#/$defs/PhononBranchSeries' } },
          highSymmetryTicks: { type: 'array', items: { $ref: '#/$defs/HighSymmetryTick' } },
          breakIndices: { type: 'array', items: { type: 'integer', minimum: 0 } },
          unit: { $ref: '#/$defs/PhononFrequencyUnit' },
        },
      },
      PhononDosSeries: {
        type: 'object',
        required: ['id', 'values'],
        properties: {
          id: { type: 'string', minLength: 1 },
          label: { type: 'string' },
          values: { type: 'array', items: { type: ['number', 'null'] } },
          isTotal: { type: 'boolean' },
          color: { type: 'string' },
          fillColor: { type: 'string' },
        },
      },
      PhononDosData: {
        type: 'object',
        required: ['frequencies', 'series', 'unit'],
        properties: {
          frequencies: { type: 'array', minItems: 1, items: { type: 'number' } },
          series: { type: 'array', minItems: 1, items: { $ref: '#/$defs/PhononDosSeries' } },
          unit: { $ref: '#/$defs/PhononFrequencyUnit' },
          densityUnit: { type: 'string' },
        },
      },
    },
  };
}

export function buildMechanicalJsonSchema(baseUrl = DEFAULT_BASE_URL): Record<string, unknown> {
  return {
    $schema: SCHEMA_DRAFT,
    $id: `${baseUrl}/mechanical.schema.json`,
    title: 'MatSci Plot Kit — Mechanical 2D Polar Anisotropy Schema',
    type: 'object',
    properties: {
      youngsModulus: { $ref: '#/$defs/MechanicalPolarSeries' },
      poissonsRatio: { $ref: '#/$defs/MechanicalPolarSeries' },
      shearModulus: { $ref: '#/$defs/MechanicalPolarSeries' },
      stiffnessTensor: { $ref: '#/$defs/StiffnessTensor2D' },
    },
    $defs: {
      MechanicalPolarPoint: {
        type: 'object',
        required: ['angleDeg', 'value'],
        properties: {
          angleDeg: { type: 'number' },
          value: { type: 'number' },
        },
      },
      MechanicalPolarSeries: {
        type: 'object',
        required: ['points'],
        properties: {
          points: {
            type: 'array',
            minItems: 3,
            items: { $ref: '#/$defs/MechanicalPolarPoint' },
          },
          unit: { type: 'string' },
          label: { type: 'string' },
        },
      },
      StiffnessTensor2D: {
        type: 'object',
        required: ['c11', 'c12', 'c22', 'c66'],
        properties: {
          c11: { type: 'number' },
          c12: { type: 'number' },
          c22: { type: 'number' },
          c66: { type: 'number' },
          c16: { type: 'number' },
          c26: { type: 'number' },
          unit: { type: 'string' },
        },
      },
    },
  };
}

export function buildOpticalJsonSchema(baseUrl = DEFAULT_BASE_URL): Record<string, unknown> {
  return {
    $schema: SCHEMA_DRAFT,
    $id: `${baseUrl}/optical.schema.json`,
    title: 'MatSci Plot Kit — Linear Optical Absorption & Anisotropy Schema',
    type: 'object',
    required: ['points'],
    properties: {
      points: {
        type: 'array',
        minItems: 1,
        items: { $ref: '#/$defs/OpticalSpectrumPoint' },
      },
      absorptionUnit: { type: 'string' },
      energyUnit: { const: 'eV' },
      wavelengthUnit: { const: 'nm' },
    },
    $defs: {
      OpticalSpectrumPoint: {
        type: 'object',
        required: ['energyEv', 'absorbX', 'absorbY'],
        properties: {
          energyEv: { type: 'number' },
          wavelengthNm: { type: 'number' },
          absorbX: { type: ['number', 'null'] },
          absorbY: { type: ['number', 'null'] },
          anisotropyRatio: { type: ['number', 'null'] },
        },
      },
    },
  };
}

export function buildPhaseDiagramJsonSchema(baseUrl = DEFAULT_BASE_URL): Record<string, unknown> {
  return {
    $schema: SCHEMA_DRAFT,
    $id: `${baseUrl}/phase-diagram.schema.json`,
    title: 'MatSci Plot Kit — Binary, Ternary & Quaternary Phase Diagram Schema',
    oneOf: [
      { $ref: '#/$defs/BinaryPhaseDiagramData' },
      { $ref: '#/$defs/TernaryPhaseDiagramData' },
      { $ref: '#/$defs/QuaternaryPhaseDiagramData' },
    ],
    $defs: {
      PhaseStabilityStatus: {
        type: 'string',
        enum: ['stable', 'metastable', 'other'],
      },
      BinaryPhasePoint: {
        type: 'object',
        required: ['id', 'formula', 'composition', 'formationEnergy', 'energyAboveHull', 'status'],
        properties: {
          id: { type: 'string', minLength: 1 },
          materialId: { type: 'string' },
          formula: { type: 'string' },
          composition: { type: 'number', minimum: 0, maximum: 1 },
          formationEnergy: { type: 'number' },
          energyAboveHull: { type: 'number', minimum: 0 },
          status: { $ref: '#/$defs/PhaseStabilityStatus' },
          spaceGroup: { type: 'string' },
          elementReference: { type: 'boolean' },
          hullVertex: { type: 'boolean' },
        },
      },
      BinaryHullSegment: {
        type: 'object',
        required: ['startPointId', 'startX', 'startEnergy', 'endPointId', 'endX', 'endEnergy'],
        properties: {
          startPointId: { type: 'string' },
          startX: { type: 'number' },
          startEnergy: { type: 'number' },
          endPointId: { type: 'string' },
          endX: { type: 'number' },
          endEnergy: { type: 'number' },
        },
      },
      BinaryPhaseDiagramData: {
        type: 'object',
        required: ['dimension', 'elements', 'points'],
        properties: {
          dimension: { const: 2 },
          elements: { type: 'array', minItems: 2, maxItems: 2, items: { type: 'string' } },
          xAxisElement: { type: 'string' },
          points: { type: 'array', items: { $ref: '#/$defs/BinaryPhasePoint' } },
          hullSegments: { type: 'array', items: { $ref: '#/$defs/BinaryHullSegment' } },
          metastableThresholdMev: { type: 'number', minimum: 0 },
          energyUnit: { type: 'string' },
        },
      },
      MulticomponentPhasePoint: {
        type: 'object',
        required: ['id', 'formula', 'fractions', 'formationEnergy', 'energyAboveHull', 'status'],
        properties: {
          id: { type: 'string', minLength: 1 },
          materialId: { type: 'string' },
          formula: { type: 'string' },
          fractions: { type: 'array', minItems: 3, maxItems: 4, items: { type: 'number' } },
          formationEnergy: { type: 'number' },
          energyAboveHull: { type: 'number', minimum: 0 },
          status: { $ref: '#/$defs/PhaseStabilityStatus' },
          spaceGroup: { type: 'string' },
          elementReference: { type: 'boolean' },
          hullVertex: { type: 'boolean' },
        },
      },
      PhaseHullFacet: {
        type: 'object',
        required: ['pointIds'],
        properties: {
          pointIds: { type: 'array', minItems: 2, items: { type: 'string' } },
        },
      },
      TernaryPhaseDiagramData: {
        type: 'object',
        required: ['dimension', 'elements', 'points', 'hullFacets'],
        properties: {
          dimension: { const: 3 },
          elements: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'string' } },
          points: { type: 'array', items: { $ref: '#/$defs/MulticomponentPhasePoint' } },
          hullFacets: { type: 'array', items: { $ref: '#/$defs/PhaseHullFacet' } },
          metastableThresholdMev: { type: 'number', minimum: 0 },
          energyUnit: { type: 'string' },
        },
      },
      QuaternaryPhaseDiagramData: {
        type: 'object',
        required: ['dimension', 'elements', 'points', 'hullCells'],
        properties: {
          dimension: { const: 4 },
          elements: { type: 'array', minItems: 4, maxItems: 4, items: { type: 'string' } },
          points: { type: 'array', items: { $ref: '#/$defs/MulticomponentPhasePoint' } },
          hullCells: { type: 'array', items: { $ref: '#/$defs/PhaseHullFacet' } },
          boundaryFacets: { type: 'array', items: { $ref: '#/$defs/PhaseHullFacet' } },
          metastableThresholdMev: { type: 'number', minimum: 0 },
          energyUnit: { type: 'string' },
        },
      },
    },
  };
}

export function buildAllJsonSchemas(baseUrl = DEFAULT_BASE_URL): {
  domains: Record<SchemaDomainKey, Record<string, unknown>>;
  bundle: Record<string, unknown>;
} {
  const domains: Record<SchemaDomainKey, Record<string, unknown>> = {
    electronic: buildElectronicJsonSchema(baseUrl),
    phonon: buildPhononJsonSchema(baseUrl),
    mechanical: buildMechanicalJsonSchema(baseUrl),
    optical: buildOpticalJsonSchema(baseUrl),
    'phase-diagram': buildPhaseDiagramJsonSchema(baseUrl),
  };

  const bundle = {
    $schema: SCHEMA_DRAFT,
    $id: `${baseUrl}/all.schema.json`,
    title: 'MatSci Plot Kit — Complete Canonical Data Schemas',
    description:
      'Combined JSON Schema catalog for all @zetamat-ai/matsci-plot-kit canonical chart payloads.',
    properties: {
      electronic: { $ref: `${baseUrl}/electronic.schema.json` },
      phonon: { $ref: `${baseUrl}/phonon.schema.json` },
      mechanical: { $ref: `${baseUrl}/mechanical.schema.json` },
      optical: { $ref: `${baseUrl}/optical.schema.json` },
      phaseDiagram: { $ref: `${baseUrl}/phase-diagram.schema.json` },
    },
    $defs: domains,
  };

  return { domains, bundle };
}
