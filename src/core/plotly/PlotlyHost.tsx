import { clsx } from 'clsx';
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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
  displaylogo: false,
  doubleClick: 'reset',
  scrollZoom: false,
  showTips: false,
};

const DEFAULT_MODULES: readonly PlotlyTraceModule[] = ['scatter'];

function hasFunctionValues(value: unknown, seen = new Set<unknown>()): boolean {
  if (typeof value === 'function') return true;
  if (!value || typeof value !== 'object') return false;
  if (seen.has(value)) return true;
  seen.add(value);
  if (Array.isArray(value)) {
    return value.some((item) => hasFunctionValues(item, seen));
  }
  for (const val of Object.values(value as Record<string, unknown>)) {
    if (hasFunctionValues(val, seen)) return true;
  }
  return false;
}

function buildResetRelayoutUpdate(layout: Record<string, unknown>): Record<string, unknown> {
  if ('polar' in layout && layout.polar && typeof layout.polar === 'object') {
    const polar = layout.polar as Record<string, unknown>;
    const radial =
      polar.radialaxis && typeof polar.radialaxis === 'object'
        ? (polar.radialaxis as Record<string, unknown>)
        : null;
    const angular =
      polar.angularaxis && typeof polar.angularaxis === 'object'
        ? (polar.angularaxis as Record<string, unknown>)
        : null;
    const update: Record<string, unknown> = {};
    if (radial && Array.isArray(radial.range)) {
      update['polar.radialaxis.range'] = [...radial.range];
      update['polar.radialaxis.autorange'] = false;
    } else {
      update['polar.radialaxis.autorange'] = true;
    }
    if (angular && typeof angular.rotation === 'number') {
      update['polar.angularaxis.rotation'] = angular.rotation;
    }
    return update;
  }

  if ('ternary' in layout && layout.ternary && typeof layout.ternary === 'object') {
    const ternary = layout.ternary as Record<string, unknown>;
    const update: Record<string, unknown> = {};
    for (const axisKey of ['aaxis', 'baxis', 'caxis'] as const) {
      const axis =
        ternary[axisKey] && typeof ternary[axisKey] === 'object'
          ? (ternary[axisKey] as Record<string, unknown>)
          : null;
      update[`ternary.${axisKey}.min`] = typeof axis?.min === 'number' ? axis.min : 0;
    }
    return update;
  }

  const update: Record<string, unknown> = {};
  const axisNames: string[] = [];
  for (const name of ['xaxis', 'yaxis', 'xaxis2', 'yaxis2'] as const) {
    if (name in layout) axisNames.push(name);
  }
  if (axisNames.length === 0) {
    axisNames.push('xaxis', 'yaxis');
  }
  for (const name of axisNames) {
    const axis =
      layout[name] && typeof layout[name] === 'object'
        ? (layout[name] as Record<string, unknown>)
        : null;
    if (axis && Array.isArray(axis.range) && axis.range.length >= 2) {
      update[`${name}.range`] = [...axis.range];
      update[`${name}.autorange`] = false;
    } else {
      update[`${name}.autorange`] = true;
    }
  }
  return update;
}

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
  const hasInitializedRef = useRef(false);
  const latestLayoutRef = useRef(layout);
  const exportBackgroundRef = useRef(plotCtx.theme.exportBackground);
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

  useLayoutEffect(() => {
    latestLayoutRef.current = layout;
    exportBackgroundRef.current = plotCtx.theme.exportBackground;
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

  const configSerialization = useMemo<{ key: string | null; raw: PlotlyConfig | undefined }>(() => {
    if (config === undefined) return { key: null, raw: undefined };
    if (hasFunctionValues(config)) return { key: null, raw: config };
    try {
      return { key: JSON.stringify(config), raw: undefined };
    } catch {
      return { key: null, raw: config };
    }
  }, [config]);

  const stableConfig = useMemo<PlotlyConfig>(() => {
    if (configSerialization.raw !== undefined) {
      return { ...DEFAULT_PLOTLY_CONFIG, ...configSerialization.raw };
    }
    if (configSerialization.key === null) return DEFAULT_PLOTLY_CONFIG;
    return {
      ...DEFAULT_PLOTLY_CONFIG,
      ...(JSON.parse(configSerialization.key) as PlotlyConfig),
    };
  }, [configSerialization.key, configSerialization.raw]);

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
          hasInitializedRef.current = false;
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
      if (
        el &&
        hasInitializedRef.current &&
        rt?.Plots?.resize &&
        el.clientWidth > 0 &&
        el.clientHeight > 0
      ) {
        void Promise.resolve(rt.Plots.resize(el)).catch(() => undefined);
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
    // Clone top-level layout so Plotly never mutates the caller's memoized layout object in place
    const layoutForReact = revision > 0 ? { ...layout, datarevision: revision } : { ...layout };

    Promise.resolve(runtime.react(el, data, layoutForReact, stableConfig))
      .then(() => {
        if (disposed) return;
        hasInitializedRef.current = true;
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
      hasInitializedRef.current = false;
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
      if (!el || !rt || !hasInitializedRef.current || typeof rt.toImage !== 'function') {
        return null;
      }

      // Preserve aspect ratio when scaling up small/square viewports to export resolution
      const clientW = el.clientWidth;
      const clientH = el.clientHeight;
      let exportWidth = options?.width;
      let exportHeight = options?.height;
      if (exportWidth === undefined || exportHeight === undefined) {
        if (clientW > 0 && clientH > 0) {
          const minScale = Math.max(1, 960 / clientW, 540 / clientH);
          exportWidth = exportWidth ?? Math.round(clientW * minScale);
          exportHeight = exportHeight ?? Math.round(clientH * minScale);
        } else {
          exportWidth = exportWidth ?? 960;
          exportHeight = exportHeight ?? 540;
        }
      }

      const prevPaperBg = latestLayoutRef.current.paper_bgcolor;
      const relayoutFn = typeof rt.relayout === 'function' ? rt.relayout : null;
      const needsOpaquePaper =
        prevPaperBg === 'transparent' &&
        Boolean(exportBackgroundRef.current) &&
        relayoutFn !== null;

      try {
        if (needsOpaquePaper && relayoutFn) {
          await relayoutFn(el, { paper_bgcolor: exportBackgroundRef.current });
        }
        const dataUrl = await rt.toImage(el, {
          format,
          width: exportWidth,
          height: exportHeight,
          scale: options?.scale ?? 2,
        });
        if (options?.filename) {
          triggerDataUrlDownload(dataUrl, options.filename);
        }
        return dataUrl;
      } catch (err: unknown) {
        const error = err instanceof Error ? err : new Error(String(err));
        callbacksRef.current.onError?.(error);
        return null;
      } finally {
        if (needsOpaquePaper && relayoutFn) {
          await Promise.resolve(relayoutFn(el, { paper_bgcolor: prevPaperBg })).catch(
            () => undefined,
          );
        }
      }
    };

    return {
      exportPng: (options) => exportImage('png', options),
      exportSvg: (options) => exportImage('svg', options),
      relayout: async (update) => {
        const el = graphDivRef.current;
        const rt = runtimeRef.current;
        if (!el || !rt || !hasInitializedRef.current || typeof rt.relayout !== 'function') return;
        await rt.relayout(el, update);
      },
      resetZoom: async () => {
        const el = graphDivRef.current;
        const rt = runtimeRef.current;
        if (!el || !rt || !hasInitializedRef.current || typeof rt.relayout !== 'function') return;
        const update = buildResetRelayoutUpdate(latestLayoutRef.current);
        await rt.relayout(el, update);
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
