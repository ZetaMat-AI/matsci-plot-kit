import type { PlotlyRuntimeLike } from '../../provider/types';
import type { PlotlyTraceModule } from './types';

export const DEFAULT_WEBGL_POINT_THRESHOLD = 5000;

let cachedCoreRuntimePromise: Promise<PlotlyRuntimeLike> | null = null;
const registeredModules = new WeakMap<PlotlyRuntimeLike, Set<PlotlyTraceModule>>();

function unwrapModuleDefault<T>(mod: unknown): T {
  if (mod && typeof mod === 'object' && 'default' in mod) {
    return (mod as { default: T }).default;
  }
  return mod as T;
}

function isPlotlyRuntime(value: unknown): value is PlotlyRuntimeLike {
  return Boolean(
    value &&
    typeof value === 'object' &&
    typeof (value as PlotlyRuntimeLike).react === 'function' &&
    typeof (value as PlotlyRuntimeLike).purge === 'function',
  );
}

async function importPlotlyCore(): Promise<PlotlyRuntimeLike> {
  if (!cachedCoreRuntimePromise) {
    cachedCoreRuntimePromise = import('plotly.js/lib/core')
      .then((mod) => {
        const candidate = unwrapModuleDefault<unknown>(mod);
        if (!isPlotlyRuntime(candidate)) {
          throw new Error(
            '[@zetamat-ai/matsci-viz-kit] Loaded plotly.js/lib/core does not expose react/purge APIs.',
          );
        }
        return candidate;
      })
      .catch((error: unknown) => {
        cachedCoreRuntimePromise = null;
        throw error instanceof Error
          ? error
          : new Error(
              '[@zetamat-ai/matsci-viz-kit] Failed to load plotly.js. Install "plotly.js" or pass a Plotly runtime to <MatsciVizProvider plotly={Plotly} />.',
            );
      });
  }
  return cachedCoreRuntimePromise;
}

async function importTraceModule(name: PlotlyTraceModule): Promise<unknown> {
  switch (name) {
    case 'scatter':
      return unwrapModuleDefault(await import('plotly.js/lib/scatter'));
    case 'scattergl':
      return unwrapModuleDefault(await import('plotly.js/lib/scattergl'));
    case 'scatterpolar':
      return unwrapModuleDefault(await import('plotly.js/lib/scatterpolar'));
    case 'scatterternary':
      return unwrapModuleDefault(await import('plotly.js/lib/scatterternary'));
  }
}

/**
 * Resolves a Plotly runtime across v2.20 - v4.x:
 * 1. If a host-injected runtime is supplied (e.g., plotly.js-dist-min), uses it directly.
 * 2. Otherwise dynamically imports `plotly.js/lib/core` and registers ONLY the requested trace modules once.
 */
export async function loadPlotlyRuntime(
  modules: readonly PlotlyTraceModule[] = ['scatter'],
  injected?: PlotlyRuntimeLike | null,
): Promise<PlotlyRuntimeLike> {
  if (injected) {
    return injected;
  }
  if (typeof window === 'undefined') {
    throw new Error('[@zetamat-ai/matsci-viz-kit] Plotly rendering requires a browser DOM.');
  }

  const runtime = await importPlotlyCore();
  if (typeof runtime.register !== 'function' || modules.length === 0) {
    return runtime;
  }

  let alreadyRegistered = registeredModules.get(runtime);
  if (!alreadyRegistered) {
    alreadyRegistered = new Set();
    registeredModules.set(runtime, alreadyRegistered);
  }

  const missing = modules.filter((modName) => !alreadyRegistered.has(modName));
  if (missing.length > 0) {
    const loaded = await Promise.all(missing.map((modName) => importTraceModule(modName)));
    runtime.register(loaded);
    for (const modName of missing) {
      alreadyRegistered.add(modName);
    }
  }

  return runtime;
}

export function shouldUseScatterGl(
  pointCount: number,
  threshold = DEFAULT_WEBGL_POINT_THRESHOLD,
): boolean {
  return threshold > 0 && pointCount >= threshold;
}

/**
 * Merges multiple line series (and optional branch seam break indices) into a single
 * `null`-separated `[x, y]` coordinate pair so Plotly draws 1 trace instead of hundreds of SVG groups.
 */
export function batchLineSeriesWithNullGaps(
  xCoords: readonly number[],
  seriesValues: readonly (readonly (number | null)[])[],
  breakIndices?: readonly number[],
): { x: Array<number | null>; y: Array<number | null> } {
  const breakSet = breakIndices?.length ? new Set(breakIndices) : null;
  const xOut: Array<number | null> = [];
  const yOut: Array<number | null> = [];

  for (const values of seriesValues) {
    const len = Math.min(xCoords.length, values.length);
    for (let i = 0; i < len; i += 1) {
      if (breakSet && i > 0 && breakSet.has(i)) {
        xOut.push(null);
        yOut.push(null);
      }
      xOut.push(xCoords[i]);
      yOut.push(values[i]);
    }
    xOut.push(null);
    yOut.push(null);
  }

  return { x: xOut, y: yOut };
}

/**
 * Iterative finite min/max scan that never risks call-stack overflow on 100k+ point arrays.
 */
export function computeFiniteBounds(
  values: Iterable<number | null | undefined>,
): [number, number] | null {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      if (value < min) min = value;
      if (value > max) max = value;
    }
  }
  return min <= max ? [min, max] : null;
}

export function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
