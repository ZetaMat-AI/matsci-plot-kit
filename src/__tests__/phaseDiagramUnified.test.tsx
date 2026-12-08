import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import { PhaseDiagram } from '../charts/phase-diagram/PhaseDiagram';
import { SAMPLE_BINARY_PHASE_DATA, SAMPLE_TERNARY_PHASE_DATA } from '../demo/fixtures';
import { MatsciPlotProvider } from '../provider';
import type { PlotlyRuntimeLike } from '../provider/types';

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

describe('Unified PhaseDiagram auto-dispatcher', () => {
  it('dispatches Binary (dimension=2) to BinaryPhaseDiagram', async () => {
    const mock = createMockPlotly();
    render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <PhaseDiagram data={SAMPLE_BINARY_PHASE_DATA} />
      </MatsciPlotProvider>,
    );
    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(1));
    expect(screen.getByText(/Mo–S Binary Phase Diagram/)).toBeInTheDocument();
  });

  it('dispatches Ternary (dimension=3) to 2D Flat when defaultTernaryViewMode="2d" and renders view mode switcher', async () => {
    const mock = createMockPlotly();
    render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <PhaseDiagram data={SAMPLE_TERNARY_PHASE_DATA} defaultTernaryViewMode="2d" />
      </MatsciPlotProvider>,
    );
    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: '3D' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2D Flat' })).toBeInTheDocument();
  });
});
