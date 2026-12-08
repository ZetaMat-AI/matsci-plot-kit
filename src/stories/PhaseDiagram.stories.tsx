import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo } from 'react';
import {
  ML2DDB_BINARY_PHASE_DATA,
  ML2DDB_QUATERNARY_PHASE_DATA,
  ML2DDB_TERNARY_PHASE_DATA,
} from '../demo/fixtures';
import {
  BinaryPhaseDiagram,
  PhaseDiagram,
  QuaternaryPhaseDiagram3D,
  TernaryPhaseDiagram2D,
  TernaryPhaseDiagram3D,
} from '../phase-diagram';
import { useMatsciPlot } from '../provider';
import type { BinaryPhaseDiagramData, BinaryPhasePoint } from '../schemas/phaseDiagram';
import { PhaseDiagramSyncProvider, usePhaseDiagramSync } from '../sync/PhaseDiagramSyncProvider';

function createDenseBinaryFixture(count: number): BinaryPhaseDiagramData {
  const hullAnchors = [
    { x: 0, e: 0 },
    { x: 1 / 5, e: -0.91 },
    { x: 1 / 4, e: -1.12 },
    { x: 1 / 3, e: -1.42 },
    { x: 2 / 3, e: -0.72 },
    { x: 1, e: 0 },
  ];

  const interpHull = (x: number) => {
    for (let i = 1; i < hullAnchors.length; i += 1) {
      const l = hullAnchors[i - 1];
      const r = hullAnchors[i];
      if (x <= r.x + 1e-9) {
        return l.e + ((x - l.x) / (r.x - l.x)) * (r.e - l.e);
      }
    }
    return 0;
  };

  const points: BinaryPhasePoint[] = [...ML2DDB_BINARY_PHASE_DATA.points];
  let seed = 42;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  const extra = Math.max(0, count - points.length);
  for (let i = 0; i < extra; i += 1) {
    const x = 0.01 + nextRand() * 0.98;
    const hullE = interpHull(x);
    const eAbove = nextRand() < 0.18 ? nextRand() * 0.05 : 0.05 + nextRand() * 0.48;
    const status = eAbove <= 0.05 ? 'metastable' : 'other';
    points.push({
      id: `dense-${i}`,
      formula: `Mo${Math.max(1, Math.round(x * 12))}S${Math.max(1, Math.round((1 - x) * 12))}`,
      composition: Number(x.toFixed(5)),
      formationEnergy: Number((hullE + eAbove).toFixed(5)),
      energyAboveHull: Number(eAbove.toFixed(5)),
      status,
    });
  }

  return {
    ...ML2DDB_BINARY_PHASE_DATA,
    points,
  };
}

function SyncedTernaryDemo() {
  const plotCtx = useMatsciPlot();
  const sync = usePhaseDiagramSync();
  const thresholdEv = (sync?.metastableThresholdMev ?? 50) / 1000;
  const visibleRows = useMemo(() => {
    return ML2DDB_TERNARY_PHASE_DATA.points
      .filter((pt) => {
        const effectiveStatus =
          pt.status === 'stable' || pt.energyAboveHull <= 1e-6
            ? 'stable'
            : pt.energyAboveHull <= thresholdEv + 1e-9
              ? 'metastable'
              : 'other';
        return sync ? sync.visibleStatuses[effectiveStatus] : true;
      })
      .sort(
        (a, b) => a.energyAboveHull - b.energyAboveHull || a.formationEnergy - b.formationEnergy,
      );
  }, [sync, thresholdEv]);

  return (
    <div
      className="mpk-root"
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1.75fr) minmax(260px, 1fr)',
        gap: 24,
        maxWidth: 1240,
        margin: '0 auto',
        alignItems: 'start',
      }}
    >
      <PhaseDiagram data={ML2DDB_TERNARY_PHASE_DATA} height={500} />

      <div
        style={{
          borderLeft: `1px solid ${plotCtx.theme.border}`,
          paddingLeft: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={{ fontWeight: 600, fontSize: 14, color: plotCtx.theme.ink }}>
          {plotCtx.locale.startsWith('zh')
            ? `联动候选结构 (${visibleRows.length})`
            : `Synced Candidates (${visibleRows.length})`}
        </div>
        <div style={{ color: plotCtx.theme.inkMuted, fontSize: 12 }}>
          {plotCtx.locale.startsWith('zh')
            ? '点击列表项可在 3D/2D 相图中同步高亮，或在图中点击散点反向选中。'
            : 'Click a row to highlight in the 3D/2D phase diagram, or click a point on the chart.'}
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            maxHeight: 468,
            overflowY: 'auto',
            paddingRight: 4,
          }}
        >
          {visibleRows.map((pt) => {
            const isSelected = sync?.selectedId === pt.id;
            const statusColor =
              pt.status === 'stable'
                ? plotCtx.theme.phaseStable
                : pt.status === 'metastable'
                  ? plotCtx.theme.phaseMetastable
                  : plotCtx.theme.phaseOther;
            return (
              <button
                key={pt.id}
                type="button"
                onClick={() => sync?.setSelectedId(isSelected ? null : pt.id)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '7px 10px',
                  borderRadius: 6,
                  border: isSelected
                    ? `1.5px solid ${plotCtx.theme.primary}`
                    : '1px solid transparent',
                  background: isSelected ? plotCtx.theme.primarySoft : 'transparent',
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontSize: 13,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: pt.status === 'stable' ? statusColor : 'transparent',
                      border: `2px solid ${statusColor}`,
                      flexShrink: 0,
                    }}
                  />
                  <strong style={{ color: plotCtx.theme.ink }}>{pt.formula}</strong>
                  <span style={{ color: plotCtx.theme.inkMuted, fontSize: 11 }}>
                    {pt.energyAboveHull > 0
                      ? `+${Math.round(pt.energyAboveHull * 1000)} meV`
                      : 'hull'}
                  </span>
                </span>
                <span
                  style={{
                    fontVariantNumeric: 'tabular-nums',
                    color: plotCtx.theme.inkMuted,
                    fontSize: 12,
                  }}
                >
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
    <div style={{ maxWidth: 960, margin: '0 auto' }}>
      <BinaryPhaseDiagram data={ML2DDB_BINARY_PHASE_DATA} height={440} />
    </div>
  ),
};

function DenseBinaryStory() {
  const denseData = useMemo(() => createDenseBinaryFixture(5000), []);
  return (
    <div style={{ maxWidth: 960, margin: '0 auto' }}>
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
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <TernaryPhaseDiagram2D data={ML2DDB_TERNARY_PHASE_DATA} height={480} />
    </div>
  ),
};

export const Ternary3DPrism: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 920, margin: '0 auto' }}>
      <TernaryPhaseDiagram3D data={ML2DDB_TERNARY_PHASE_DATA} height={520} />
    </div>
  ),
};

export const Quaternary3DTetrahedron: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 920, margin: '0 auto' }}>
      <QuaternaryPhaseDiagram3D data={ML2DDB_QUATERNARY_PHASE_DATA} height={540} />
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
