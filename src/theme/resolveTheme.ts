import type { CSSProperties } from 'react';
import { DEFAULT_THEME } from './presets';
import type { MatsciPlotThemeOverride, MatsciPlotThemeTokens, ThreeThemePalette } from './types';

export function resolveTheme(
  override?: MatsciPlotThemeOverride,
  base: MatsciPlotThemeTokens = DEFAULT_THEME,
): MatsciPlotThemeTokens {
  if (!override) {
    return base;
  }
  return {
    ...base,
    ...override,
    seriesPalette: override.seriesPalette ?? base.seriesPalette,
  };
}

export function createMatsciPlotTheme(
  override?: MatsciPlotThemeOverride,
  base: MatsciPlotThemeTokens = DEFAULT_THEME,
): MatsciPlotThemeTokens {
  return resolveTheme(override, base);
}

export function themeToCssVariables(theme: MatsciPlotThemeTokens): CSSProperties {
  return {
    '--mpk-font-family': theme.fontFamily,
    '--mpk-font-mono': theme.monoFontFamily,
    '--mpk-surface': theme.surface,
    '--mpk-surface-soft': theme.surfaceSoft,
    '--mpk-plot-bg': theme.plotBackground,
    '--mpk-paper-bg': theme.paperBackground,
    '--mpk-ink': theme.ink,
    '--mpk-ink-muted': theme.inkMuted,
    '--mpk-border': theme.border,
    '--mpk-border-strong': theme.borderStrong,
    '--mpk-primary': theme.primary,
    '--mpk-primary-soft': theme.primarySoft,
    '--mpk-accent': theme.accent,
    '--mpk-danger': theme.danger,
    '--mpk-focus': theme.focus,
    '--mpk-tooltip-bg': theme.tooltipBackground,
    '--mpk-tooltip-border': theme.tooltipBorder,
    '--mpk-tooltip-text': theme.tooltipText,
  } as CSSProperties;
}

export function themeToPlotlyBaseLayout(theme: MatsciPlotThemeTokens): Record<string, unknown> {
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

export function hexToRgba(hex: string, alpha: number, fallbackRgb = '31, 59, 92'): string {
  const normalized = hex.trim();
  const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(normalized);
  let int: number | null = null;
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    int = Number.parseInt(`${r}${r}${g}${g}${b}${b}`, 16);
  } else {
    const fullMatch = /^#([0-9a-fA-F]{6})$/.exec(normalized);
    if (fullMatch) {
      int = Number.parseInt(fullMatch[1], 16);
    }
  }
  if (int === null) return `rgba(${fallbackRgb}, ${alpha})`;
  return `rgba(${(int >> 16) & 255}, ${(int >> 8) & 255}, ${int & 255}, ${alpha})`;
}

export function themeToThreePalette(theme: MatsciPlotThemeTokens): ThreeThemePalette {
  return {
    background: parseHexColorToNumber(theme.surface, 0xffffff),
    exportBackground: theme.exportBackground,
    ink: theme.ink,
    inkHex: parseHexColorToNumber(theme.ink, 0x172536),
    inkMuted: theme.inkMuted,
    gridHex: parseHexColorToNumber(theme.axis, 0x475569),
    stableHex: parseHexColorToNumber(theme.phaseStable, 0x1f3b5c),
    metastableHex: parseHexColorToNumber(theme.phaseMetastable, 0x5d84b3),
    otherHex: parseHexColorToNumber(theme.phaseOther, 0xc27635),
    hullHex: parseHexColorToNumber(theme.phaseHull, 0x1f3b5c),
    hullFillHex: parseHexColorToNumber(theme.phaseHullFill, 0x5eaa78),
    selectionHex: parseHexColorToNumber(theme.phaseSelection, 0x0f766e),
  };
}
