import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo } from 'react';
import {
  BinaryPhaseDiagram,
  PhaseDiagram,
  QuaternaryPhaseDiagram3D,
  TernaryPhaseDiagram2D,
  TernaryPhaseDiagram3D,
} from '../phase-diagram';
import {
  SAMPLE_BINARY_PHASE_DATA,
  SAMPLE_QUATERNARY_PHASE_DATA,
  SAMPLE_TERNARY_PHASE_DATA,
} from '../demo/fixtures';
import type { BinaryPhaseDiagramData, BinaryPhasePoint } from '../schemas/phaseDiagram';
import { PhaseDiagramSyncProvider, usePhaseDiagramSync } from '../sync/PhaseDiagramSyncProvider';

function createDenseBinaryFixture(count: number): BinaryPhaseDiagramData {
  const points: BinaryPhasePoint[] = [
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
      id: 'ref-S',
      formula: 'S',
      composition: 1,
      formationEnergy: 0,
      energyAboveHull: 0,
      status: 'stable',
      elementReference: true,
      hullVertex: true,
    },
    {
      id: 'stable-MoS2',
      materialId: 'ml2d-0001',
      formula: 'MoS2',
      composition: 2 / 3,
      formationEnergy: -0.92,
      energyAboveHull: 0,
      status: 'stable',
      hullVertex: true,
    },
    {
      id: 'stable-Mo2S3',
      materialId: 'ml2d-0002',
      formula: 'Mo2S3',
      composition: 0.6,
      formationEnergy: -0.84,
      energyAboveHull: 0,
      status: 'stable',
      hullVertex: true,
    },
  ];

  let seed = 42;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  for (let i = 0; i < count; i += 1) {
    const x = 0.02 + nextRand() * 0.96;
    const hullE =
      x <= 0.6
        ? (-0.84 / 0.6) * x
        : x <= 2 / 3
          ? -0.84 + ((-0.92 + 0.84) / (2 / 3 - 0.6)) * (x - 0.6)
          : -0.92 + (0.92 / (1 / 3)) * (x - 2 / 3);
    const eAbove = nextRand() < 0.2 ? nextRand() * 0.05 : 0.05 + nextRand() * 0.42;
    const status = eAbove <= 0.05 ? 'metastable' : 'other';
    points.push({
      id: `cand-${i}`,
      formula: `Mo${Math.max(1, Math.round((1 - x) * 10))}S${Math.max(1, Math.round(x * 10))}`,
      composition: Number(x.toFixed(4)),
      formationEnergy: Number((hullE + eAbove).toFixed(4)),
      energyAboveHull: Number(eAbove.toFixed(4)),
      status,
    });
  }

  return {
    dimension: 2,
    elements: ['Mo', 'S'],
    xAxisElement: 'S',
    metastableThresholdMev: 50,
    energyUnit: 'eV/atom',
    points,
  };
}

function SyncedTernaryDemo() {
  const sync = usePhaseDiagramSync();
  const thresholdEv = (sync?.metastableThresholdMev ?? 50) / 1000;
  const visibleRows = useMemo(() => {
    return SAMPLE_TERNARY_PHASE_DATA.points.filter((pt) => {
      const effectiveStatus =
        pt.status === 'stable' || pt.energyAboveHull <= 1e-6
          ? 'stable'
          : pt.energyAboveHull <= thresholdEv + 1e-9
            ? 'metastable'
            : 'other';
      return sync ? sync.visibleStatuses[effectiveStatus] : true;
    });
  }, [sync, thresholdEv]);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1.6fr) minmax(260px, 1fr)',
        gap: 16,
        maxWidth: 1220,
        margin: '0 auto',
        alignItems: 'start',
      }}
    >
      <PhaseDiagram data={SAMPLE_TERNARY_PHASE_DATA} height={460} />

      <div
        style={{
          border: '1px solid #d5dbe5',
          borderRadius: 10,
          padding: 12,
          background: '#ffffff',
          fontFamily: 'system-ui, sans-serif',
          fontSize: 13,
        }}
      >
        <div style={{ fontWeight: 600, marginBottom: 8 }}>
          Synced Candidates ({visibleRows.length})
        </div>
        <div style={{ color: '#64748b', fontSize: 12, marginBottom: 10 }}>
          Click a row to highlight in the 3D/2D phase diagram, or click a point on the chart.
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {visibleRows.map((pt) => {
            const isSelected = sync?.selectedId === pt.id;
            return (
              <button
                key={pt.id}
                type="button"
                onClick={() => sync?.setSelectedId(isSelected ? null : pt.id)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: isSelected ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                  background: isSelected ? '#eff6ff' : '#f8fafc',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <span>
                  <strong>{pt.formula}</strong>{' '}
                  <span style={{ color: '#64748b', fontSize: 11 }}>({pt.status})</span>
                </span>
                <span style={{ fontVariantNumeric: 'tabular-nums', color: '#334155' }}>
                  {pt.formationEnergy.toFixed(2)} eV/atom
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const meta: Meta = {
  title: 'Phase Diagram/Binary, Ternary & Quaternary',
};

export default meta;

export const Binary2D: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 920, margin: '0 auto' }}>
      <BinaryPhaseDiagram data={SAMPLE_BINARY_PHASE_DATA} height={420} />
    </div>
  ),
};

function DenseBinaryStory() {
  const denseData = useMemo(() => createDenseBinaryFixture(5000), []);
  return (
    <div style={{ maxWidth: 920, margin: '0 auto' }}>
      <BinaryPhaseDiagram
        data={denseData}
        height={440}
        subtitle="5,000 candidates — automatically upgraded to Plotly scattergl WebGL"
      />
    </div>
  );
}

export const BinaryDenseWebGL: StoryObj = {
  render: () => <DenseBinaryStory />,
};

export const Ternary2DFlat: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      <TernaryPhaseDiagram2D data={SAMPLE_TERNARY_PHASE_DATA} height={460} />
    </div>
  ),
};

export const Ternary3DPrism: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 880, margin: '0 auto' }}>
      <TernaryPhaseDiagram3D data={SAMPLE_TERNARY_PHASE_DATA} height={480} />
    </div>
  ),
};

export const Quaternary3DTetrahedron: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 880, margin: '0 auto' }}>
      <QuaternaryPhaseDiagram3D data={SAMPLE_QUATERNARY_PHASE_DATA} height={500} />
    </div>
  ),
};

export const UnifiedTernaryWithSyncedTable: StoryObj = {
  render: () => (
    <PhaseDiagramSyncProvider defaultTernaryViewMode="3d" defaultMetastableThresholdMev={50}>
      <SyncedTernaryDemo />
    </PhaseDiagramSyncProvider>
  ),
};
