import type { PlotlyLayout, PlotlyTrace, PlotlyTraceModule } from '../../core/plotly';
import type { MatsciPlotMessages } from '../../i18n/types';
import type { MechanicalPolarPoint, MechanicalPolarSeries } from '../../schemas/mechanical';
import { hexToRgba, themeToPlotlyBaseLayout } from '../../theme/resolveTheme';
import type { MatsciPlotThemeTokens } from '../../theme/types';

export interface MechanicalPolarStats {
  min: number;
  max: number;
  maxAbs: number;
  hasNegative: boolean;
  isIsotropic: boolean;
}

export interface NormalizedMechanicalPolar {
  closedPoints: MechanicalPolarPoint[];
  stats: MechanicalPolarStats;
}

export function normalizeMechanicalPolarSeries(
  series: MechanicalPolarSeries | null | undefined,
): NormalizedMechanicalPolar | null {
  if (!series || series.points.length < 3) return null;

  const cleaned = series.points
    .filter((pt) => Number.isFinite(pt.angleDeg) && Number.isFinite(pt.value))
    .map((pt) => ({
      angleDeg: ((pt.angleDeg % 360) + 360) % 360,
      value: pt.value,
    }))
    .sort((a, b) => a.angleDeg - b.angleDeg);

  if (cleaned.length < 3) return null;

  // Deduplicate identical angles
  const deduped: MechanicalPolarPoint[] = [];
  for (const pt of cleaned) {
    const prev = deduped[deduped.length - 1];
    if (!prev || Math.abs(prev.angleDeg - pt.angleDeg) > 1e-6) {
      deduped.push(pt);
    }
  }
  if (deduped.length < 3) return null;

  const first = deduped[0];
  const last = deduped[deduped.length - 1];
  const closedPoints =
    360 - last.angleDeg + first.angleDeg > 1e-4
      ? [...deduped, { angleDeg: first.angleDeg + 360, value: first.value }]
      : deduped;

  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  let maxAbs = 0;
  for (const pt of deduped) {
    if (pt.value < min) min = pt.value;
    if (pt.value > max) max = pt.value;
    const abs = Math.abs(pt.value);
    if (abs > maxAbs) maxAbs = abs;
  }

  return {
    closedPoints,
    stats: {
      min,
      max,
      maxAbs,
      hasNegative: min < -1e-9,
      isIsotropic: max - min <= Math.max(maxAbs * 1e-3, 1e-4),
    },
  };
}

export function interpolatePolarValueAtAngle(
  normalized: NormalizedMechanicalPolar,
  angleDeg: number,
): number | null {
  const target = ((angleDeg % 360) + 360) % 360;
  const pts = normalized.closedPoints;
  if (pts.length === 0) return null;

  // Handle wrap-around segment when first sample starts after 0° (e.g. target = 2°, first = 5°)
  const queryAngles = target < pts[0].angleDeg ? [target + 360, target] : [target];
  for (const query of queryAngles) {
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      if (query >= a.angleDeg && query <= b.angleDeg) {
        const span = b.angleDeg - a.angleDeg;
        if (span <= 1e-9) return a.value;
        const t = (query - a.angleDeg) / span;
        return a.value + t * (b.value - a.value);
      }
    }
  }

  let best = pts[0];
  let bestDist = Math.abs(pts[0].angleDeg - target);
  for (let i = 1; i < pts.length; i += 1) {
    const dist = Math.min(
      Math.abs((pts[i].angleDeg % 360) - target),
      360 - Math.abs((pts[i].angleDeg % 360) - target),
    );
    if (dist < bestDist) {
      bestDist = dist;
      best = pts[i];
    }
  }
  return best.value;
}

export interface SplitSignedPolarCurves {
  posR: Array<number | null>;
  posTheta: Array<number | null>;
  posSigned: Array<number | null>;
  negR: Array<number | null>;
  negTheta: Array<number | null>;
  negSigned: Array<number | null>;
}

/**
 * Splits a closed signed polar curve into non-negative `|r|` positive and negative lobes
 * with exact linear zero-crossing interpolation to `r = 0`, preventing Plotly's 180° flip
 * on negative radii and avoiding visual gaps at sign changes.
 */
export function splitSignedPolarCurves(
  points: readonly MechanicalPolarPoint[],
): SplitSignedPolarCurves {
  const posR: Array<number | null> = [];
  const posTheta: Array<number | null> = [];
  const posSigned: Array<number | null> = [];
  const negR: Array<number | null> = [];
  const negTheta: Array<number | null> = [];
  const negSigned: Array<number | null> = [];

  const pushPos = (theta: number | null, r: number | null, signed: number | null) => {
    posTheta.push(theta);
    posR.push(r);
    posSigned.push(signed);
  };
  const pushNeg = (theta: number | null, r: number | null, signed: number | null) => {
    negTheta.push(theta);
    negR.push(r);
    negSigned.push(signed);
  };

  for (let i = 0; i < points.length; i += 1) {
    const cur = points[i];
    const curTheta = cur.angleDeg % 360;
    const isPos = cur.value >= 0;

    if (i > 0) {
      const prev = points[i - 1];
      const prevPos = prev.value >= 0;
      if (prevPos !== isPos) {
        const denom = cur.value - prev.value;
        const frac = Math.abs(denom) > 1e-12 ? -prev.value / denom : 0.5;
        const crossTheta = (prev.angleDeg + frac * (cur.angleDeg - prev.angleDeg)) % 360;
        if (prevPos) {
          pushPos(crossTheta, 0, 0);
          pushPos(null, null, null);
          pushNeg(crossTheta, 0, 0);
        } else {
          pushNeg(crossTheta, 0, 0);
          pushNeg(null, null, null);
          pushPos(crossTheta, 0, 0);
        }
      }
    }

    if (isPos) {
      pushPos(curTheta, cur.value, cur.value);
    } else {
      pushNeg(curTheta, Math.abs(cur.value), cur.value);
    }
  }

  return { posR, posTheta, posSigned, negR, negTheta, negSigned };
}

export function buildMechanicalAngleCursorTrace(
  normalized: NormalizedMechanicalPolar,
  activeAngle: number,
  color: string,
  theme: MatsciPlotThemeTokens,
): { trace: PlotlyTrace; value: number } | null {
  if (!Number.isFinite(activeAngle)) return null;
  const value = interpolatePolarValueAtAngle(normalized, activeAngle);
  if (value === null) return null;
  const displayAngle = ((activeAngle % 360) + 360) % 360;
  const absVal = Math.abs(value);
  const markerColor = value < 0 ? theme.auxeticNegative : color;
  return {
    value,
    trace: {
      type: 'scatterpolar',
      mode: 'lines+markers',
      name: '',
      r: [0, absVal],
      theta: [displayAngle, displayAngle],
      line: { color: theme.accent, width: 1.5, dash: 'dot' },
      marker: {
        size: [0, 8],
        color: [theme.accent, markerColor],
        line: { color: theme.surface, width: 2 },
      },
      hoverinfo: 'skip',
      showlegend: false,
    },
  };
}

export interface BuildMechanicalPolarPlotOptions {
  series: MechanicalPolarSeries | null | undefined;
  symbol: string;
  color: string;
  unit?: string;
  theme: MatsciPlotThemeTokens;
  messages: MatsciPlotMessages;
  activeAngle?: number | null;
}

export interface BuiltMechanicalPolarPlot {
  traces: PlotlyTrace[];
  layout: PlotlyLayout;
  modules: PlotlyTraceModule[];
  normalized: NormalizedMechanicalPolar | null;
  activeValue: number | null;
}

export function buildMechanicalPolarPlot({
  series,
  symbol,
  color,
  unit,
  theme,
  messages,
  activeAngle,
}: BuildMechanicalPolarPlotOptions): BuiltMechanicalPolarPlot {
  const normalized = normalizeMechanicalPolarSeries(series);
  if (!normalized) {
    return {
      traces: [],
      layout: themeToPlotlyBaseLayout(theme),
      modules: ['scatterpolar'],
      normalized: null,
      activeValue: null,
    };
  }

  const rawUnit = (unit ?? series?.unit ?? '').trim();
  const resolvedUnit =
    rawUnit === '无量纲' || rawUnit.toLowerCase() === 'dimensionless' ? '' : rawUnit;
  const unitSuffix = resolvedUnit ? ` ${resolvedUnit}` : '';
  const { stats, closedPoints } = normalized;
  const traces: PlotlyTrace[] = [];

  if (!stats.hasNegative) {
    traces.push({
      type: 'scatterpolar',
      mode: 'lines',
      name: series?.label ?? symbol,
      r: closedPoints.map((pt) => pt.value),
      theta: closedPoints.map((pt) => pt.angleDeg % 360),
      customdata: closedPoints.map((pt) => pt.value),
      fill: 'toself',
      fillcolor: hexToRgba(color, 0.14),
      line: { color, width: 2.2 },
      hovertemplate: `${messages.mechanical.angleLabel} = %{theta:.0f}°<br>${symbol} = %{customdata:.3f}${unitSuffix}<extra></extra>`,
      showlegend: false,
    });
  } else {
    const split = splitSignedPolarCurves(closedPoints);
    if (split.posR.some((v) => v !== null)) {
      traces.push({
        type: 'scatterpolar',
        mode: 'lines',
        name: messages.mechanical.positive,
        r: split.posR,
        theta: split.posTheta,
        customdata: split.posSigned,
        line: { color, width: 2.2 },
        connectgaps: false,
        hovertemplate: `${messages.mechanical.angleLabel} = %{theta:.0f}°<br>${symbol} = %{customdata:.3f}${unitSuffix}<extra>${messages.mechanical.positive}</extra>`,
        showlegend: true,
      });
    }
    if (split.negR.some((v) => v !== null)) {
      traces.push({
        type: 'scatterpolar',
        mode: 'lines',
        name: messages.mechanical.negativeAuxetic,
        r: split.negR,
        theta: split.negTheta,
        customdata: split.negSigned,
        line: { color: theme.auxeticNegative, width: 2.2, dash: 'dash' },
        connectgaps: false,
        hovertemplate: `${messages.mechanical.angleLabel} = %{theta:.0f}°<br>${symbol} = %{customdata:.3f}${unitSuffix}<extra>${messages.mechanical.negativeAuxetic}</extra>`,
        showlegend: true,
      });
    }
  }

  let activeValue: number | null = null;
  if (typeof activeAngle === 'number' && Number.isFinite(activeAngle)) {
    const cursor = buildMechanicalAngleCursorTrace(normalized, activeAngle, color, theme);
    if (cursor) {
      activeValue = cursor.value;
      traces.push(cursor.trace);
    }
  }

  const radialUpper = stats.maxAbs > 0 ? Number((stats.maxAbs * 1.12).toPrecision(3)) : 1;

  const layout: PlotlyLayout = {
    ...themeToPlotlyBaseLayout(theme),
    margin: { t: 24, r: 30, b: 40, l: 30 },
    showlegend: stats.hasNegative,
    legend: stats.hasNegative
      ? {
          orientation: 'h',
          x: 0.5,
          xanchor: 'center',
          y: -0.14,
          yanchor: 'top',
          font: { size: 11, color: theme.inkMuted },
          bgcolor: 'transparent',
        }
      : undefined,
    polar: {
      bgcolor: theme.plotBackground,
      angularaxis: {
        direction: 'counterclockwise',
        rotation: 0,
        dtick: 30,
        linecolor: theme.axis,
        gridcolor: theme.grid,
        tickfont: { color: theme.inkMuted, size: 11 },
      },
      radialaxis: {
        visible: true,
        range: [0, radialUpper],
        nticks: 4,
        angle: 135,
        tickangle: 0,
        linecolor: theme.axis,
        gridcolor: theme.grid,
        tickfont: { color: theme.inkMuted, size: 10 },
      },
    },
  };

  return {
    traces,
    layout,
    modules: ['scatterpolar'],
    normalized,
    activeValue,
  };
}

export { extractHoverPolarAngle } from '../../core/plotly/plotlyEvents';
