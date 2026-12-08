import { render, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vite-plus/test';
import {
  batchLineSeriesWithNullGaps,
  computeFiniteBounds,
  PlotlyHost,
  shouldUseScatterGl,
  type PlotlyHostHandle,
} from '../core/plotly';
import { MatsciPlotProvider } from '../provider';
import type { PlotlyRuntimeLike } from '../provider/types';

function createMockPlotly() {
  const react = vi.fn().mockResolvedValue(undefined);
  const relayout = vi.fn().mockResolvedValue(undefined);
  const purge = vi.fn();
  const toImage = vi.fn().mockResolvedValue('data:image/png;base64,MOCK');
  const resize = vi.fn();
  const runtime: PlotlyRuntimeLike = {
    react,
    relayout,
    purge,
    toImage,
    Plots: { resize },
  };
  return { runtime, react, relayout, purge, toImage, resize };
}

describe('PlotlyHost & Plotly performance utilities', () => {
  it('calls Plotly.react once, avoids spurious redraws on structurally equal config, and purges on unmount', async () => {
    const mock = createMockPlotly();
    const data = [{ type: 'scatter', x: [0, 1], y: [0, 2] }];
    const layout = { title: { text: 'Test' } };
    const handleRef = createRef<PlotlyHostHandle>();

    const { rerender, unmount } = render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <PlotlyHost ref={handleRef} data={data} layout={layout} config={{ scrollZoom: false }} />
      </MatsciPlotProvider>,
    );

    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(1));

    // Re-render with a fresh inline config object containing identical keys/values
    rerender(
      <MatsciPlotProvider plotly={mock.runtime}>
        <PlotlyHost ref={handleRef} data={data} layout={layout} config={{ scrollZoom: false }} />
      </MatsciPlotProvider>,
    );

    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(1));

    const png = await handleRef.current?.exportPng({ width: 800, height: 500 });
    expect(png).toBe('data:image/png;base64,MOCK');
    expect(mock.toImage).toHaveBeenCalledTimes(1);

    await handleRef.current?.resetZoom();
    expect(mock.relayout).toHaveBeenCalledTimes(1);

    unmount();
    expect(mock.purge).toHaveBeenCalledTimes(1);
  });

  it('batches multi-band curves and seam breaks into a single null-separated trace', () => {
    const batched = batchLineSeriesWithNullGaps(
      [0, 1, 2, 3],
      [
        [10, 11, 12, 13],
        [20, 21, 22, 23],
      ],
      [2],
    );
    expect(batched.x).toEqual([0, 1, null, 2, 3, null, 0, 1, null, 2, 3, null]);
    expect(batched.y).toEqual([10, 11, null, 12, 13, null, 20, 21, null, 22, 23, null]);
  });

  it('computes finite bounds iteratively on 100k+ point arrays without stack overflow', () => {
    const large = Array.from({ length: 120_000 }, (_, i) => (i === 50_000 ? -42.5 : i * 0.01));
    expect(computeFiniteBounds(large)).toEqual([-42.5, 1199.99]);
    expect(shouldUseScatterGl(120_000)).toBe(true);
    expect(shouldUseScatterGl(500)).toBe(false);
  });
});
