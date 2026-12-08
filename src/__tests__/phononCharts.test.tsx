import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import {
  buildPhononPlot,
  PhononBandChart,
  PhononBandDosChart,
  PhononDosChart,
} from '../charts/phonon';
import { SAMPLE_PHONON_DATA } from '../demo/fixtures';
import { EN_MESSAGES } from '../i18n';
import { MatsciPlotProvider } from '../provider';
import type { PlotlyRuntimeLike } from '../provider/types';
import { THZ_TO_CM1 } from '../schemas/phonon';
import { DEFAULT_THEME } from '../theme';

function createMockPlotly() {
  const react = vi.fn().mockResolvedValue(undefined);
  const relayout = vi.fn().mockResolvedValue(undefined);
  const purge = vi.fn();
  const runtime: PlotlyRuntimeLike = {
    react,
    relayout,
    purge,
    toImage: vi.fn().mockResolvedValue('data:image/png;base64,MOCK'),
    Plots: { resize: vi.fn() },
  };
  return { runtime, react, relayout, purge };
}

describe('Phonon Dispersion & DOS Charts', () => {
  it('scales frequencies accurately from THz to cm-1 without clipping >10 values', () => {
    const built = buildPhononPlot({
      dispersion: SAMPLE_PHONON_DATA.dispersion,
      dos: SAMPLE_PHONON_DATA.dos,
      unit: 'cm-1',
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
    });
    const yAxis = built.layout.yaxis as { range?: number[]; title?: { text?: string } };
    expect(yAxis.title?.text).toContain('cm⁻¹');
    expect(yAxis.range?.[1]).toBeGreaterThan(10 * THZ_TO_CM1);
  });

  it('switches THz to cm-1 in-place via Plotly.react without purging/remounting', async () => {
    const mock = createMockPlotly();
    render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <PhononBandDosChart
          dispersion={SAMPLE_PHONON_DATA.dispersion}
          dos={SAMPLE_PHONON_DATA.dos}
        />
      </MatsciPlotProvider>,
    );

    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'cm⁻¹' }));
    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(2));
    expect(mock.purge).not.toHaveBeenCalled();
  });

  it('renders standalone PhononBandChart and PhononDosChart cleanly', async () => {
    const mock = createMockPlotly();
    render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <PhononBandChart data={SAMPLE_PHONON_DATA.dispersion} />
        <PhononDosChart data={SAMPLE_PHONON_DATA.dos} />
      </MatsciPlotProvider>,
    );
    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(2));
  });
});
