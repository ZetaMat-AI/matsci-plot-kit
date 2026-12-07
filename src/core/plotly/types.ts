import type { CSSProperties, Ref } from 'react';
import type { PlotlyRuntimeLike } from '../../provider/types';

// @agent-extract-start:plotly-host-types
export type PlotlyTraceModule = 'scatter' | 'scattergl' | 'scatterpolar' | 'scatterternary';

export type PlotlyTrace = Record<string, unknown>;
export type PlotlyLayout = Record<string, unknown>;
export type PlotlyConfig = Record<string, unknown>;

export interface PlotlyExportOptions {
  format?: 'png' | 'svg';
  width?: number;
  height?: number;
  scale?: number;
  filename?: string;
}

export interface PlotlyHostHandle {
  /** Export current chart to a PNG data URL (and optionally trigger browser download). */
  exportPng: (options?: Omit<PlotlyExportOptions, 'format'>) => Promise<string | null>;
  /** Export current chart to an SVG data URL (and optionally trigger browser download). */
  exportSvg: (options?: Omit<PlotlyExportOptions, 'format'>) => Promise<string | null>;
  /** Perform an incremental Plotly.relayout without rebuilding traces. */
  relayout: (update: Record<string, unknown>) => Promise<void>;
  /** Reset axes to autorange. */
  resetZoom: () => Promise<void>;
  /** Trigger an immediate container resize sync. */
  resize: () => void;
  /** Direct reference to the underlying Plotly graph HTMLElement. */
  getGraphDiv: () => HTMLElement | null;
}

export interface PlotlyHostProps {
  /** Plotly trace definitions. */
  data: readonly PlotlyTrace[];
  /** Plotly layout definition. */
  layout: PlotlyLayout;
  /** Optional Plotly config overrides (structurally stabilized to avoid spurious redraws). */
  config?: PlotlyConfig;
  /** Required Plotly trace modules to auto-register when using modular `plotly.js/lib/*`. */
  modules?: readonly PlotlyTraceModule[];
  /** Optional explicit Plotly runtime override (e.g., `plotly.js-dist-min`). */
  plotly?: PlotlyRuntimeLike | null;
  /** Increment to force Plotly.react update when mutating layout fields externally. */
  revision?: number;
  className?: string;
  style?: CSSProperties;
  onRelayout?: (event: Record<string, unknown>) => void;
  onClick?: (event: Record<string, unknown>) => void;
  onHover?: (event: Record<string, unknown>) => void;
  onUnhover?: (event: Record<string, unknown>) => void;
  onDoubleClick?: () => void;
  onLegendClick?: (event: Record<string, unknown>) => boolean | void;
  onReady?: (graphDiv: HTMLElement) => void;
  onError?: (error: Error) => void;
  ref?: Ref<PlotlyHostHandle>;
}
// @agent-extract-end:plotly-host-types

export interface PlotlyEventElement extends HTMLDivElement {
  on?: (eventName: string, handler: (...args: unknown[]) => unknown) => void;
  removeListener?: (eventName: string, handler: (...args: unknown[]) => unknown) => void;
  removeAllListeners?: (eventName?: string) => void;
}
