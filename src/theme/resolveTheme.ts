import type { CSSProperties } from 'react';
import { DARK_THEME, LIGHT_THEME } from './presets';
import type {
  MatsciVizThemeInput,
  MatsciVizThemeTokens,
  ResolvedThemeMode,
  ThreeThemePalette,
} from './types';

export function resolveTheme(
  input: MatsciVizThemeInput | undefined,
  systemPrefersDark = false,
): MatsciVizThemeTokens {
  if (!input || input === 'light') {
    return LIGHT_THEME;
  }
  if (input === 'dark') {
    return DARK_THEME;
  }
  if (input === 'auto') {
    return systemPrefersDark ? DARK_THEME : LIGHT_THEME;
  }
  const baseMode: ResolvedThemeMode = input.mode ?? (systemPrefersDark ? 'dark' : 'light');
  const base = baseMode === 'dark' ? DARK_THEME : LIGHT_THEME;
  return {
    ...base,
    ...input,
    mode: baseMode,
    seriesPalette: input.seriesPalette ?? base.seriesPalette,
  };
}

export function themeToCssVariables(theme: MatsciVizThemeTokens): CSSProperties {
  return {
    '--mvk-font-family': theme.fontFamily,
    '--mvk-font-mono': theme.monoFontFamily,
    '--mvk-surface': theme.surface,
    '--mvk-surface-soft': theme.surfaceSoft,
    '--mvk-plot-bg': theme.plotBackground,
    '--mvk-paper-bg': theme.paperBackground,
    '--mvk-ink': theme.ink,
    '--mvk-ink-muted': theme.inkMuted,
    '--mvk-border': theme.border,
    '--mvk-border-strong': theme.borderStrong,
    '--mvk-primary': theme.primary,
    '--mvk-primary-soft': theme.primarySoft,
    '--mvk-accent': theme.accent,
    '--mvk-danger': theme.danger,
    '--mvk-focus': theme.focus,
    '--mvk-tooltip-bg': theme.tooltipBackground,
    '--mvk-tooltip-border': theme.tooltipBorder,
    '--mvk-tooltip-text': theme.tooltipText,
  } as CSSProperties;
}

export function themeToPlotlyBaseLayout(theme: MatsciVizThemeTokens): Record<string, unknown> {
  return {
    autosize: true,
    paper_bgcolor: theme.paperBackground,
    plot_bgcolor: theme.plotBackground,
    font: {
      family: theme.fontFamily,
      size: 13,
      color: theme.inkMuted,
    },
    hoverlabel: {
      bgcolor: theme.tooltipBackground,
      bordercolor: theme.tooltipBorder,
      font: {
        family: theme.fontFamily,
        size: 12,
        color: theme.tooltipText,
      },
    },
    colorway: [...theme.seriesPalette],
  };
}

export function parseHexColorToNumber(color: string, fallback = 0x172536): number {
  const normalized = color.trim();
  const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(normalized);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return Number.parseInt(`${r}${r}${g}${g}${b}${b}`, 16);
  }
  const fullMatch = /^#([0-9a-fA-F]{6})/.exec(normalized);
  if (fullMatch) {
    return Number.parseInt(fullMatch[1], 16);
  }
  return fallback;
}

export function themeToThreePalette(theme: MatsciVizThemeTokens): ThreeThemePalette {
  return {
    background: parseHexColorToNumber(theme.surface, theme.mode === 'dark' ? 0x0f1722 : 0xffffff),
    exportBackground: theme.exportBackground,
    ink: theme.ink,
    inkHex: parseHexColorToNumber(theme.ink, theme.mode === 'dark' ? 0xe7eef7 : 0x172536),
    inkMuted: theme.inkMuted,
    gridHex: parseHexColorToNumber(theme.axis, theme.mode === 'dark' ? 0x8fa3bc : 0x475569),
    stableHex: parseHexColorToNumber(theme.phaseStable, 0x1f3b5c),
    metastableHex: parseHexColorToNumber(theme.phaseMetastable, 0x5d84b3),
    otherHex: parseHexColorToNumber(theme.phaseOther, 0xc27635),
    hullHex: parseHexColorToNumber(theme.phaseHull, 0x1f3b5c),
    hullFillHex: parseHexColorToNumber(theme.phaseHullFill, 0x5eaa78),
    selectionHex: parseHexColorToNumber(theme.phaseSelection, 0x0f766e),
  };
}
