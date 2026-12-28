import { useEffect, useRef, type RefObject } from 'react';
import type { PlotlyHostHandle } from './types';

export interface HoverLineSpec {
  axis: 'x' | 'y';
  value: number | null;
  color: string;
  width?: number;
}

export function createHoverCrosshairShape(
  axis: 'x' | 'y',
  value: number,
  color: string,
  width = 1.2,
): Record<string, unknown> {
  if (axis === 'x') {
    return {
      type: 'line',
      xref: 'x',
      yref: 'paper',
      x0: value,
      x1: value,
      y0: 0,
      y1: 1,
      line: { color, width, dash: 'dot' },
      layer: 'above',
    };
  }
  return {
    type: 'line',
    xref: 'paper',
    yref: 'y',
    x0: 0,
    x1: 1,
    y0: value,
    y1: value,
    line: { color, width, dash: 'dot' },
    layer: 'above',
  };
}

/**
 * Updates a Plotly hover crosshair line incrementally via RAF-coalesced `Plotly.relayout({ shapes })`
 * without rebuilding traces or triggering a full `Plotly.react` redraw on mousemove.
 */
export function usePlotlyHoverShape(
  hostRef: RefObject<PlotlyHostHandle | null>,
  baseShapes: readonly Record<string, unknown>[] | undefined,
  spec: HoverLineSpec,
  enabled = true,
  suppressRef?: RefObject<boolean>,
): void {
  const rafRef = useRef<number | null>(null);
  const hasAppliedHoverRef = useRef(false);
  const { axis, value, color, width } = spec;

  useEffect(() => {
    if (!enabled) {
      hasAppliedHoverRef.current = false;
      return;
    }
    const isSuppressed = Boolean(suppressRef?.current);
    const isFiniteValue = !isSuppressed && typeof value === 'number' && Number.isFinite(value);

    // Avoid firing an unnecessary relayout on initial mount when no hover line is active
    if (!isFiniteValue && !hasAppliedHoverRef.current) {
      return;
    }

    const apply = () => {
      const host = hostRef.current;
      if (!host) return;
      const base = baseShapes ? [...baseShapes] : [];
      if (isFiniteValue) {
        hasAppliedHoverRef.current = true;
        base.push(createHoverCrosshairShape(axis, value, color, width));
      } else {
        hasAppliedHoverRef.current = false;
      }
      void Promise.resolve(host.relayout({ shapes: base })).catch(() => undefined);
    };

    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      apply();
      return;
    }

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      apply();
    });

    return () => {
      if (rafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [hostRef, baseShapes, axis, value, color, width, enabled, suppressRef]);
}
