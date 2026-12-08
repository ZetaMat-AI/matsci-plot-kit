import { clsx } from 'clsx';
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { useResizeObserver } from 'use-resize-observer';
import { useMatsciPlot } from '../../provider/MatsciPlotProvider';
import type { PlotlyRuntimeLike } from '../../provider/types';
import { triggerDataUrlDownload } from '../domUtils';
import { loadPlotlyRuntime } from './plotlyLoader';
import type {
  PlotlyConfig,
  PlotlyEventElement,
  PlotlyExportOptions,
  PlotlyHostProps,
  PlotlyTraceModule,
} from './types';

const DEFAULT_PLOTLY_CONFIG: PlotlyConfig = {
  responsive: false,
  displayModeBar: false,
  doubleClick: 'reset',
  scrollZoom: false,
  showTips: false,
};

const DEFAULT_MODULES: readonly PlotlyTraceModule[] = ['scatter'];

/**
 * React 19 native imperative Plotly.js host:
 * - Zero `react-plotly.js` dependency (compatible with Plotly v2.20 - v4.x and React 19).
 * - Coalesced ResizeObserver sizing (handles sidebar/layout resizes, not only window resize).
 * - Structurally stabilized config so inline config objects never cause redundant `Plotly.react` calls.
 * - Clean `Plotly.purge` teardown on unmount.
 */
export function PlotlyHost({
  data,
  layout,
  config,
  modules = DEFAULT_MODULES,
  plotly: plotlyProp,
  revision = 0,
  className,
  style,
  onRelayout,
  onClick,
  onHover,
  onUnhover,
  onDoubleClick,
  onLegendClick,
  onReady,
  onError,
  ref,
}: PlotlyHostProps) {
  const plotCtx = useMatsciPlot({ plotly: plotlyProp });
  const graphDivRef = useRef<PlotlyEventElement | null>(null);
  const runtimeRef = useRef<PlotlyRuntimeLike | null>(plotCtx.plotly);
  const resizeRafRef = useRef<number | null>(null);
  const unbindListenersRef = useRef<(() => void) | null>(null);
  const boundRuntimeRef = useRef<PlotlyRuntimeLike | null>(null);
  const [runtime, setRuntime] = useState<PlotlyRuntimeLike | null>(() => plotCtx.plotly);

  const callbacksRef = useRef({
    onRelayout,
    onClick,
    onHover,
    onUnhover,
    onDoubleClick,
    onLegendClick,
    onReady,
    onError,
  });

  useEffect(() => {
    callbacksRef.current = {
      onRelayout,
      onClick,
      onHover,
      onUnhover,
      onDoubleClick,
      onLegendClick,
      onReady,
      onError,
    };
  });

  const modulesKey = modules.join('|');
  const stableModules = useMemo<readonly PlotlyTraceModule[]>(
    () => (modulesKey ? (modulesKey.split('|') as PlotlyTraceModule[]) : DEFAULT_MODULES),
    [modulesKey],
  );

  const configKey = useMemo(() => (config === undefined ? null : JSON.stringify(config)), [config]);
  const stableConfig = useMemo<PlotlyConfig>(() => {
    if (configKey === null) return DEFAULT_PLOTLY_CONFIG;
    return { ...DEFAULT_PLOTLY_CONFIG, ...(JSON.parse(configKey) as PlotlyConfig) };
  }, [configKey]);

  const unbindPlotlyListeners = useCallback(() => {
    unbindListenersRef.current?.();
    unbindListenersRef.current = null;
    boundRuntimeRef.current = null;
  }, []);

  const ensurePlotlyListenersBound = useCallback(
    (el: PlotlyEventElement, activeRuntime: PlotlyRuntimeLike) => {
      if (boundRuntimeRef.current === activeRuntime && unbindListenersRef.current) {
        return;
      }
      unbindPlotlyListeners();
      if (typeof el.on !== 'function') return;

      const handleRelayout = (event: unknown) => {
        callbacksRef.current.onRelayout?.((event ?? {}) as Record<string, unknown>);
      };
      const handleClick = (event: unknown) => {
        callbacksRef.current.onClick?.((event ?? {}) as Record<string, unknown>);
      };
      const handleHover = (event: unknown) => {
        callbacksRef.current.onHover?.((event ?? {}) as Record<string, unknown>);
      };
      const handleUnhover = (event: unknown) => {
        callbacksRef.current.onUnhover?.((event ?? {}) as Record<string, unknown>);
      };
      const handleDoubleClick = () => {
        callbacksRef.current.onDoubleClick?.();
      };
      const handleLegendClick = (event: unknown) =>
        callbacksRef.current.onLegendClick?.((event ?? {}) as Record<string, unknown>);

      el.on('plotly_relayout', handleRelayout);
      el.on('plotly_click', handleClick);
      el.on('plotly_hover', handleHover);
      el.on('plotly_unhover', handleUnhover);
      el.on('plotly_doubleclick', handleDoubleClick);
      el.on('plotly_legendclick', handleLegendClick);

      boundRuntimeRef.current = activeRuntime;
      unbindListenersRef.current = () => {
        if (typeof el.removeListener === 'function') {
          el.removeListener('plotly_relayout', handleRelayout);
          el.removeListener('plotly_click', handleClick);
          el.removeListener('plotly_hover', handleHover);
          el.removeListener('plotly_unhover', handleUnhover);
          el.removeListener('plotly_doubleclick', handleDoubleClick);
          el.removeListener('plotly_legendclick', handleLegendClick);
        } else if (typeof el.removeAllListeners === 'function') {
          el.removeAllListeners();
        }
      };
    },
    [unbindPlotlyListeners],
  );

  useEffect(() => {
    let cancelled = false;
    loadPlotlyRuntime(stableModules, plotCtx.plotly)
      .then((loaded) => {
        if (cancelled) return;
        const prevRuntime = runtimeRef.current;
        const el = graphDivRef.current;
        if (prevRuntime && prevRuntime !== loaded && el) {
          unbindPlotlyListeners();
          prevRuntime.purge(el);
        }
        runtimeRef.current = loaded;
        setRuntime((prev) => (prev === loaded ? prev : loaded));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const error = err instanceof Error ? err : new Error(String(err));
        callbacksRef.current.onError?.(error);
      });
    return () => {
      cancelled = true;
    };
  }, [stableModules, plotCtx.plotly, unbindPlotlyListeners]);

  const scheduleResize = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (resizeRafRef.current !== null) return;
    resizeRafRef.current = window.requestAnimationFrame(() => {
      resizeRafRef.current = null;
      const el = graphDivRef.current;
      const rt = runtimeRef.current;
      if (el && rt?.Plots?.resize && el.clientWidth > 0 && el.clientHeight > 0) {
        void rt.Plots.resize(el);
      }
    });
  }, []);

  useResizeObserver<HTMLDivElement>({
    ref: graphDivRef,
    onResize: scheduleResize,
  });

  useEffect(() => {
    const el = graphDivRef.current;
    if (!el || !runtime) return;

    let disposed = false;
    const layoutWithRevision = revision > 0 ? { ...layout, datarevision: revision } : layout;

    Promise.resolve(runtime.react(el, data, layoutWithRevision, stableConfig))
      .then(() => {
        if (disposed) return;
        ensurePlotlyListenersBound(el, runtime);
        callbacksRef.current.onReady?.(el);
      })
      .catch((err: unknown) => {
        if (disposed) return;
        const error = err instanceof Error ? err : new Error(String(err));
        callbacksRef.current.onError?.(error);
      });

    return () => {
      disposed = true;
    };
  }, [runtime, data, layout, stableConfig, revision, ensurePlotlyListenersBound]);

  useEffect(() => {
    const el = graphDivRef.current;
    return () => {
      if (resizeRafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(resizeRafRef.current);
        resizeRafRef.current = null;
      }
      unbindPlotlyListeners();
      if (el && runtimeRef.current) {
        runtimeRef.current.purge(el);
      }
    };
  }, [unbindPlotlyListeners]);

  useImperativeHandle(ref, () => {
    const exportImage = async (
      format: 'png' | 'svg',
      options?: Omit<PlotlyExportOptions, 'format'>,
    ): Promise<string | null> => {
      const el = graphDivRef.current;
      const rt = runtimeRef.current;
      if (!el || !rt || typeof rt.toImage !== 'function') return null;
      const dataUrl = await rt.toImage(el, {
        format,
        width: options?.width ?? Math.max(el.clientWidth, 960),
        height: options?.height ?? Math.max(el.clientHeight, 540),
        scale: options?.scale ?? 2,
      });
      if (options?.filename) {
        triggerDataUrlDownload(dataUrl, options.filename);
      }
      return dataUrl;
    };

    return {
      exportPng: (options) => exportImage('png', options),
      exportSvg: (options) => exportImage('svg', options),
      relayout: async (update) => {
        const el = graphDivRef.current;
        const rt = runtimeRef.current;
        if (!el || !rt || typeof rt.relayout !== 'function') return;
        await rt.relayout(el, update);
      },
      resetZoom: async () => {
        const el = graphDivRef.current;
        const rt = runtimeRef.current;
        if (!el || !rt || typeof rt.relayout !== 'function') return;
        await rt.relayout(el, {
          'xaxis.autorange': true,
          'yaxis.autorange': true,
          'xaxis2.autorange': true,
          'yaxis2.autorange': true,
        });
      },
      resize: scheduleResize,
      getGraphDiv: () => graphDivRef.current,
    };
  }, [scheduleResize]);

  return (
    <div
      ref={graphDivRef}
      className={clsx('mpk-host-canvas', className)}
      data-slot="plotly-host"
      style={style}
    />
  );
}
