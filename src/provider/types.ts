import type { ReactNode } from 'react';
import type {
  MatsciPlotLocale,
  MatsciPlotMessages,
  MatsciPlotMessagesOverride,
} from '../i18n/types';
import type { MatsciPlotThemeOverride, MatsciPlotThemeTokens } from '../theme/types';

/**
 * Minimal structural interface satisfied by Plotly.js v2.20+, v3.x, v4.x,
 * `plotly.js/lib/core`, and `plotly.js-dist-min`.
 */
export interface PlotlyRuntimeLike {
  react: (
    root: HTMLElement,
    data: readonly Record<string, unknown>[],
    layout?: Record<string, unknown>,
    config?: Record<string, unknown>,
  ) => Promise<HTMLElement> | HTMLElement;
  relayout?: (
    root: HTMLElement,
    update: Record<string, unknown>,
  ) => Promise<HTMLElement> | HTMLElement;
  restyle?: (
    root: HTMLElement,
    update: Record<string, unknown>,
    traces?: number | number[],
  ) => Promise<HTMLElement> | HTMLElement;
  purge: (root: HTMLElement) => void;
  toImage?: (
    root: HTMLElement,
    opts?: {
      format?: 'png' | 'svg' | 'jpeg' | 'webp';
      width?: number;
      height?: number;
      scale?: number;
    },
  ) => Promise<string>;
  register?: (modules: unknown[]) => void;
  Plots?: {
    resize?: (root: HTMLElement) => Promise<void> | void;
  };
}

// @agent-extract-start:provider-props
export interface MatsciPlotProviderProps {
  /** Active locale ('en' | 'zh-CN' | any locale added via registerLocale). Defaults to 'en'. */
  locale?: MatsciPlotLocale;
  /** Partial theme token overrides merged onto DEFAULT_THEME (or parent Provider theme). */
  theme?: MatsciPlotThemeOverride;
  /** Partial dictionary override merged on top of the active locale. */
  messages?: MatsciPlotMessagesOverride;
  /** Optional host-provided Plotly runtime (e.g., plotly.js-dist-min or custom build). */
  plotly?: PlotlyRuntimeLike | null;
  /** Optional className added to the scoped theme wrapper element. */
  className?: string;
  children: ReactNode;
}
// @agent-extract-end:provider-props

export interface MatsciPlotContextValue {
  locale: MatsciPlotLocale;
  theme: MatsciPlotThemeTokens;
  messages: MatsciPlotMessages;
  plotly: PlotlyRuntimeLike | null;
}

export interface MatsciPlotLocalOverrides {
  locale?: MatsciPlotLocale;
  theme?: MatsciPlotThemeOverride;
  texts?: MatsciPlotMessagesOverride;
  plotly?: PlotlyRuntimeLike | null;
}
