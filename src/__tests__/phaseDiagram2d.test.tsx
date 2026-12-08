import { render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import {
  BinaryPhaseDiagram,
  buildBinaryPhasePlot,
  buildTernary2DPlot,
  TernaryPhaseDiagram2D,
} from '../charts/phase-diagram/2d';
import { SAMPLE_BINARY_PHASE_DATA, SAMPLE_TERNARY_PHASE_DATA } from '../demo/fixtures';
import { EN_MESSAGES } from '../i18n';
import { MatsciPlotProvider } from '../provider';
import type { PlotlyRuntimeLike } from '../provider/types';
import { DEFAULT_PHASE_STATUS_VISIBILITY, PhaseDiagramSyncProvider } from '../sync';
import { DEFAULT_THEME } from '../theme';

function createMockPlotly() {
  const react = vi.fn().mockResolvedValue(undefined);
  const purge = vi.fn();
  const runtime: PlotlyRuntimeLike = {
    react,
    relayout: vi.fn().mockResolvedValue(undefined),
    purge,
    toImage: vi.fn().mockResolvedValue('data:image/png;base64,MOCK'),
    Plots: { resize: vi.fn() },
  };
  return { runtime, react, purge };
}

describe('2D Phase Diagrams (Binary & Ternary Planar)', () => {
  it('auto-upgrades dense binary phase diagrams (>=5000 points) to WebGL scattergl', () => {
    const densePoints = Array.from({ length: 5200 }, (_, i) => ({
      id: `p-${i}`,
      formula: 'MoS2',
      composition: i / 5199,
      formationEnergy: -Math.sin((i / 5199) * Math.PI) + (i % 10) * 0.02,
      energyAboveHull: (i % 10) * 0.02,
      status: (i % 10 === 0 ? 'stable' : 'other') as 'stable' | 'other',
    }));
    const built = buildBinaryPhasePlot({
      data: { dimension: 2, elements: ['Mo', 'S'], points: densePoints },
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
      visibleStatuses: DEFAULT_PHASE_STATUS_VISIBILITY,
    });
    expect(built.modules).toContain('scattergl');
    expect(built.traces[0]?.type).toBe('scattergl');
  });

  it('batches all ternary 2D facets into single fill + single edge scatterternary trace without duplicate eV/atom units', () => {
    const built = buildTernary2DPlot({
      data: SAMPLE_TERNARY_PHASE_DATA,
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
      visibleStatuses: DEFAULT_PHASE_STATUS_VISIBILITY,
      selectedId: 'ml2d-0101',
    });
    expect(built.modules).toEqual(['scatterternary']);
    // 1 fill + 1 edge + 2 status traces (metastable, stable) + 1 selection ring = 5 traces total
    expect(built.traces).toHaveLength(5);
    const stableTrace = built.traces.find((t) => t.name === 'Stable') as {
      hovertemplate?: string;
    };
    expect(stableTrace.hovertemplate).not.toContain('(eV/atom): %{customdata[2]:.3f} eV/atom');
    expect(stableTrace.hovertemplate).toContain('Formation Energy: %{customdata[2]:.3f} eV/atom');
  });

  it('renders BinaryPhaseDiagram and TernaryPhaseDiagram2D inside shared PhaseDiagramSyncProvider', async () => {
    const mock = createMockPlotly();
    render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <PhaseDiagramSyncProvider>
          <BinaryPhaseDiagram data={SAMPLE_BINARY_PHASE_DATA} />
          <TernaryPhaseDiagram2D data={SAMPLE_TERNARY_PHASE_DATA} />
        </PhaseDiagramSyncProvider>
      </MatsciPlotProvider>,
    );
    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(2));
  });
});
