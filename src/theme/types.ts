// @agent-extract-start:theme-types
export type ThemeMode = 'light' | 'dark' | 'auto';
export type ResolvedThemeMode = 'light' | 'dark';

export interface MatsciVizThemeTokens {
  mode: ResolvedThemeMode;
  fontFamily: string;
  monoFontFamily: string;
  surface: string;
  surfaceSoft: string;
  plotBackground: string;
  paperBackground: string;
  exportBackground: string;
  ink: string;
  inkMuted: string;
  border: string;
  borderStrong: string;
  grid: string;
  axis: string;
  zeroLine: string;
  primary: string;
  primarySoft: string;
  accent: string;
  danger: string;
  focus: string;
  tooltipBackground: string;
  tooltipBorder: string;
  tooltipText: string;
  seriesPalette: readonly string[];
  bandPrimary: string;
  spinUp: string;
  spinDown: string;
  socBandA: string;
  socBandB: string;
  bandEdgeMarker: string;
  bandEdgeStroke: string;
  dosTotal: string;
  dosTotalFill: string;
  auxeticNegative: string;
  phaseStable: string;
  phaseMetastable: string;
  phaseOther: string;
  phaseHull: string;
  phaseHullFill: string;
  phaseSelection: string;
}

export type MatsciVizThemeOverride = Partial<MatsciVizThemeTokens>;
export type MatsciVizThemeInput = ThemeMode | MatsciVizThemeOverride;
// @agent-extract-end:theme-types

export interface ThreeThemePalette {
  background: number;
  exportBackground: string;
  ink: string;
  inkHex: number;
  inkMuted: string;
  gridHex: number;
  stableHex: number;
  metastableHex: number;
  otherHex: number;
  hullHex: number;
  hullFillHex: number;
  selectionHex: number;
}
