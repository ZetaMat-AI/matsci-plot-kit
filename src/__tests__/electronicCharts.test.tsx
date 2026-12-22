import { render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import {
  BandDosChart,
  BandStructureChart,
  buildElectronicPlot,
  DensityOfStatesChart,
} from '../charts/electronic';
import { SAMPLE_ELECTRONIC_DATA } from '../demo/fixtures';
import { EN_MESSAGES } from '../i18n';
import { MatsciPlotProvider } from '../provider';
import type { PlotlyRuntimeLike } from '../provider/types';
import { EnergyRangeSyncProvider } from '../sync';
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

describe('Electronic Structure Charts (Band, DOS, BandDos)', () => {
  it('batches 50 bands into 1 null-separated trace instead of 50 SVG traces', () => {
    const kDistances = Array.from({ length: 20 }, (_, i) => i * 0.1);
    const series = Array.from({ length: 50 }, (_, b) => ({
      id: `b-${b}`,
      values: kDistances.map((k) => -3 + b * 0.15 + Math.sin(k)),
    }));
    const built = buildElectronicPlot({
      band: { kDistances, series },
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
    });
    expect(built.traces).toHaveLength(1);
    expect(built.traces[0]?.type).toBe('scatter');
  });

  it('gives standalone DOS full [0, 1] x-domain (fixing empty left gap bug)', () => {
    const built = buildElectronicPlot({
      dos: SAMPLE_ELECTRONIC_DATA.dos,
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
    });
    const xaxis = built.layout.xaxis as { domain?: number[] };
    expect(xaxis.domain).toEqual([0, 1]);
    expect(built.layout.xaxis2).toBeUndefined();
  });

  it('aligns coupled Band+DOS on dual axes with yaxis2.matches = "y"', () => {
    const built = buildElectronicPlot({
      band: SAMPLE_ELECTRONIC_DATA.band,
      dos: SAMPLE_ELECTRONIC_DATA.dos,
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
    });
    const yaxis2 = built.layout.yaxis2 as { matches?: string };
    expect(yaxis2.matches).toBe('y');
    expect(built.layout.xaxis2).toBeDefined();
  });

  it('renders standalone BandStructureChart, DensityOfStatesChart, and coupled BandDosChart cleanly', async () => {
    const mock = createMockPlotly();
    render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <EnergyRangeSyncProvider defaultYRange={[-1.5, 3.5]}>
          <BandStructureChart data={SAMPLE_ELECTRONIC_DATA.band} />
          <DensityOfStatesChart data={SAMPLE_ELECTRONIC_DATA.dos} />
        </EnergyRangeSyncProvider>
        <BandDosChart band={SAMPLE_ELECTRONIC_DATA.band} dos={SAMPLE_ELECTRONIC_DATA.dos} />
      </MatsciPlotProvider>,
    );

    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(3));
    const firstLayout = mock.react.mock.calls[0]?.[2] as { yaxis?: { range?: number[] } };
    const secondLayout = mock.react.mock.calls[1]?.[2] as { yaxis?: { range?: number[] } };
    expect(firstLayout.yaxis?.range).toEqual([-1.5, 3.5]);
    expect(secondLayout.yaxis?.range).toEqual([-1.5, 3.5]);
  });

  it('suppresses VBM/CBM markers for exact zero bandGap, frames metals as [-2, 2], and merges duplicate/seam ticks', () => {
    const builtZeroGap = buildElectronicPlot({
      band: {
        kDistances: [0, 0.5, 0.5, 1.0],
        series: [{ id: 'b0', values: [-0.8, -0.1, 0.2, 0.9] }],
        highSymmetryTicks: [
          { position: 0, label: 'Γ' },
          { position: 0.5, label: 'X' },
          { position: 0.5, label: 'Y' },
          { position: 1.0, label: 'Γ' },
        ],
        markers: [
          { x: 0.5, y: 0, kind: 'vbm', label: 'VBM' },
          { x: 0.5, y: 0, kind: 'cbm', label: 'CBM' },
        ],
        bandGap: 0,
      },
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
    });
    expect(builtZeroGap.traces.some((t) => t.mode === 'markers')).toBe(false);
    expect(builtZeroGap.defaultYRange).toEqual([-2, 2]);
    const xaxis = builtZeroGap.layout.xaxis as { ticktext?: string[]; tickvals?: number[] };
    expect(xaxis.ticktext).toEqual(['Γ', 'X|Y', 'Γ']);
    expect(xaxis.tickvals).toEqual([0, 0.5, 1.0]);

    // Continuous band crossing E=0 without explicit bandGap also infers metal gap = 0 -> [-2, 2]
    const builtMetal = buildElectronicPlot({
      band: {
        kDistances: [0, 0.5, 1.0],
        series: [{ id: 'b0', values: [-0.4, -0.1, 0.3] }],
      },
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
    });
    expect(builtMetal.defaultYRange).toEqual([-2, 2]);
  });
});
