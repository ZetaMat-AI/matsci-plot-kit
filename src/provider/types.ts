import type { ReactNode } from 'react';
import type { MatsciVizLocale, MatsciVizMessages, MatsciVizMessagesOverride } from '../i18n/types';
import type { MatsciVizThemeInput, MatsciVizThemeTokens, ResolvedThemeMode } from '../theme/types';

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
export interface MatsciVizProviderProps {
  /** Active locale ('en' | 'zh-CN' | any locale added via registerLocale). Defaults to 'en'. */
  locale?: MatsciVizLocale;
  /** Theme preset ('light' | 'dark' | 'auto') or partial custom token override. Defaults to 'light'. */
  theme?: MatsciVizThemeInput;
  /** Partial dictionary override merged on top of the active locale. */
  messages?: MatsciVizMessagesOverride;
  /** Optional host-provided Plotly runtime (e.g., plotly.js-dist-min or custom build). */
  plotly?: PlotlyRuntimeLike | null;
  /** Optional className added to the scoped theme wrapper element. */
  className?: string;
  children: ReactNode;
}
// @agent-extract-end:provider-props

export interface MatsciVizContextValue {
  locale: MatsciVizLocale;
  resolvedThemeMode: ResolvedThemeMode;
  theme: MatsciVizThemeTokens;
  messages: MatsciVizMessages;
  plotly: PlotlyRuntimeLike | null;
}

export interface MatsciVizLocalOverrides {
  locale?: MatsciVizLocale;
  theme?: MatsciVizThemeInput;
  texts?: MatsciVizMessagesOverride;
  plotly?: PlotlyRuntimeLike | null;
}
