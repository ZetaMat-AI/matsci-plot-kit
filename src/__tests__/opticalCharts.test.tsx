import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import {
  buildOpticalAbsorptionPlot,
  buildOpticalAnisotropyPlot,
  OpticalSpectrumGroup,
} from '../charts/optical';
import { SAMPLE_OPTICAL_DATA } from '../demo/fixtures';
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

describe('Linear Optical Spectra Charts (Absorption & Anisotropy)', () => {
  it('switches between eV and nm coordinate projection with automatic visible Y-rescaling', () => {
    const evPlot = buildOpticalAbsorptionPlot({
      data: SAMPLE_OPTICAL_DATA,
      unit: 'ev',
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
    });
    const nmPlot = buildOpticalAnisotropyPlot({
      data: SAMPLE_OPTICAL_DATA,
      unit: 'nm',
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
    });
    const evXAxis = evPlot.layout.xaxis as { title?: { text?: string } };
    const nmXAxis = nmPlot.layout.xaxis as { title?: { text?: string }; range?: number[] };
    expect(evXAxis.title?.text).toContain('eV');
    expect(nmXAxis.title?.text).toContain('nm');
    expect(nmXAxis.range?.[0]).toBeGreaterThanOrEqual(150);
    expect(nmXAxis.range?.[1]).toBeLessThanOrEqual(1500);
  });

  it('syncs eV <-> nm toggle across both Absorption and Anisotropy charts in-place without purging Plotly', async () => {
    const mock = createMockPlotly();
    render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <OpticalSpectrumGroup data={SAMPLE_OPTICAL_DATA} />
      </MatsciPlotProvider>,
    );

    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(2));

    fireEvent.click(screen.getByRole('button', { name: 'nm' }));
    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(4));
    expect(mock.purge).not.toHaveBeenCalled();

    const latestAbsLayout = mock.react.mock.calls[2]?.[2] as {
      xaxis?: { title?: { text?: string } };
    };
    const latestAnisoLayout = mock.react.mock.calls[3]?.[2] as {
      xaxis?: { title?: { text?: string } };
    };
    expect(latestAbsLayout.xaxis?.title?.text).toContain('nm');
    expect(latestAnisoLayout.xaxis?.title?.text).toContain('nm');
  });
});
