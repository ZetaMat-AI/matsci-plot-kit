import { render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import {
  buildMechanicalPolarPlot,
  MechanicalPolarGroup,
  splitSignedPolarCurves,
} from '../charts/mechanical';
import { SAMPLE_MECHANICAL_DATA } from '../demo/fixtures';
import { EN_MESSAGES } from '../i18n';
import { MatsciPlotProvider } from '../provider';
import type { PlotlyRuntimeLike } from '../provider/types';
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

describe('Mechanical 2D Polar Charts (Plotly scatterpolar)', () => {
  it('splits auxetic negative values into |r| positive & dashed negative traces with zero-crossing interpolation', () => {
    const built = buildMechanicalPolarPlot({
      series: SAMPLE_MECHANICAL_DATA.poissonsRatio,
      symbol: 'ν(θ)',
      color: '#2563eb',
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
    });
    expect(built.modules).toEqual(['scatterpolar']);
    expect(built.normalized?.stats.hasNegative).toBe(true);
    expect(built.traces).toHaveLength(2);

    const negTrace = built.traces[1] as { r: Array<number | null>; line?: { dash?: string } };
    expect(negTrace.line?.dash).toBe('dash');
    // Every plotted r on negative trace must be >= 0 so Plotly never flips angles by 180 deg
    for (const r of negTrace.r) {
      if (r !== null) expect(r).toBeGreaterThanOrEqual(0);
    }
  });

  it('interpolates exact zero crossings when sign flips between adjacent samples', () => {
    const split = splitSignedPolarCurves([
      { angleDeg: 0, value: 0.2 },
      { angleDeg: 90, value: -0.2 },
      { angleDeg: 180, value: 0.2 },
      { angleDeg: 360, value: 0.2 },
    ]);
    expect(split.posTheta).toContain(45);
    expect(split.negTheta).toContain(45);
    expect(split.negTheta).toContain(135);
  });

  it('renders synced 3-chart MechanicalPolarGroup and supports C_ij stiffnessTensor-only input', async () => {
    const mock = createMockPlotly();
    render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <MechanicalPolarGroup data={{ stiffnessTensor: SAMPLE_MECHANICAL_DATA.stiffnessTensor }} />
      </MatsciPlotProvider>,
    );
    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(3));
  });
});
