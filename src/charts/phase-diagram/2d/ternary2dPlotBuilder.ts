import type { PlotlyLayout, PlotlyTrace, PlotlyTraceModule } from '../../../core/plotly';
import type { MatsciPlotMessages } from '../../../i18n/types';
import type {
  MulticomponentPhasePoint,
  TernaryPhaseDiagramData,
} from '../../../schemas/phaseDiagram';
import type { PhaseStatusKey, PhaseStatusVisibility } from '../../../sync/PhaseDiagramSyncProvider';
import { hexToRgba, themeToPlotlyBaseLayout } from '../../../theme/resolveTheme';
import type { MatsciPlotThemeTokens } from '../../../theme/types';
import {
  classifyPhasePointStatus,
  formatEnergyAboveHull,
  getPhaseStatusColor,
  getPhaseStatusLabel,
} from '../shared/phaseDiagramControls';

const DRAW_ORDER: readonly PhaseStatusKey[] = ['other', 'metastable', 'stable'];

export interface BuildTernary2DPlotOptions {
  data: TernaryPhaseDiagramData | null | undefined;
  theme: MatsciPlotThemeTokens;
  messages: MatsciPlotMessages;
  visibleStatuses: PhaseStatusVisibility;
  selectedId?: string | null;
  metastableThresholdMev?: number;
  showFacetFill?: boolean;
}

export interface BuiltTernary2DPlot {
  traces: PlotlyTrace[];
  layout: PlotlyLayout;
  modules: PlotlyTraceModule[];
}

/**
 * Builds Plotly `scatterternary` traces with batched null-separated hull edges & fills
 * (avoiding N separate SVG trace groups when rendering large ternary convex hulls).
 */
export function buildTernary2DPlot({
  data,
  theme,
  messages,
  visibleStatuses,
  selectedId,
  metastableThresholdMev,
  showFacetFill = true,
}: BuildTernary2DPlotOptions): BuiltTernary2DPlot {
  if (!data || data.points.length === 0) {
    return {
      traces: [],
      layout: themeToPlotlyBaseLayout(theme),
      modules: ['scatterternary'],
    };
  }

  const thresholdMev = metastableThresholdMev ?? data.metastableThresholdMev ?? 50;
  const energyUnit = data.energyUnit ?? messages.phaseDiagram.energyUnit;
  const traces: PlotlyTrace[] = [];

  const pointById = new Map<string, MulticomponentPhasePoint>();
  for (const pt of data.points) {
    pointById.set(pt.id, pt);
    if (pt.materialId) pointById.set(pt.materialId, pt);
  }

  // Batch deduplicated hull edges into ONE trace & optional facet fills into ONE trace
  const edgeA: Array<number | null> = [];
  const edgeB: Array<number | null> = [];
  const edgeC: Array<number | null> = [];
  const fillA: Array<number | null> = [];
  const fillB: Array<number | null> = [];
  const fillC: Array<number | null> = [];
  const seenEdges = new Set<string>();

  for (const facet of data.hullFacets) {
    const verts = facet.pointIds
      .map((id) => pointById.get(id))
      .filter((pt): pt is MulticomponentPhasePoint => Boolean(pt));
    if (verts.length < 3) continue;

    if (showFacetFill) {
      fillA.push(
        verts[0].fractions[0] ?? 0,
        verts[1].fractions[0] ?? 0,
        verts[2].fractions[0] ?? 0,
        verts[0].fractions[0] ?? 0,
        null,
      );
      fillB.push(
        verts[0].fractions[1] ?? 0,
        verts[1].fractions[1] ?? 0,
        verts[2].fractions[1] ?? 0,
        verts[0].fractions[1] ?? 0,
        null,
      );
      fillC.push(
        verts[0].fractions[2] ?? 0,
        verts[1].fractions[2] ?? 0,
        verts[2].fractions[2] ?? 0,
        verts[0].fractions[2] ?? 0,
        null,
      );
    }

    const pairs: Array<[MulticomponentPhasePoint, MulticomponentPhasePoint]> = [
      [verts[0], verts[1]],
      [verts[1], verts[2]],
      [verts[2], verts[0]],
    ];
    for (const [u, v] of pairs) {
      const key = u.id < v.id ? `${u.id}|${v.id}` : `${v.id}|${u.id}`;
      if (seenEdges.has(key)) continue;
      seenEdges.add(key);
      edgeA.push(u.fractions[0] ?? 0, v.fractions[0] ?? 0, null);
      edgeB.push(u.fractions[1] ?? 0, v.fractions[1] ?? 0, null);
      edgeC.push(u.fractions[2] ?? 0, v.fractions[2] ?? 0, null);
    }
  }

  if (showFacetFill && fillA.length > 0) {
    traces.push({
      type: 'scatterternary',
      mode: 'lines',
      name: '',
      a: fillA,
      b: fillB,
      c: fillC,
      fill: 'toself',
      fillcolor: hexToRgba(theme.phaseHullFill, 0.09, '94, 170, 120'),
      line: { color: 'transparent', width: 0 },
      hoverinfo: 'skip',
      showlegend: false,
      connectgaps: false,
    });
  }

  if (edgeA.length > 0) {
    traces.push({
      type: 'scatterternary',
      mode: 'lines',
      name: 'Hull',
      a: edgeA,
      b: edgeB,
      c: edgeC,
      line: { color: theme.phaseHull, width: 1.3 },
      hoverinfo: 'skip',
      showlegend: false,
      connectgaps: false,
    });
  }

  const classifiedPoints = data.points.map((pt) => ({
    point: pt,
    effectiveStatus: classifyPhasePointStatus(pt, thresholdMev),
  }));
  const visibleEntries = classifiedPoints.filter((entry) => visibleStatuses[entry.effectiveStatus]);
  const byStatus: Record<PhaseStatusKey, MulticomponentPhasePoint[]> = {
    stable: [],
    metastable: [],
    other: [],
  };
  for (const entry of visibleEntries) {
    byStatus[entry.effectiveStatus].push(entry.point);
  }

  for (const status of DRAW_ORDER) {
    const records = byStatus[status];
    if (records.length === 0) continue;
    const color = getPhaseStatusColor(status, theme);
    const isStable = status === 'stable';
    const label = getPhaseStatusLabel(status, thresholdMev, messages);

    traces.push({
      type: 'scatterternary',
      mode: 'markers',
      name: label,
      a: records.map((r) => r.fractions[0] ?? 0),
      b: records.map((r) => r.fractions[1] ?? 0),
      c: records.map((r) => r.fractions[2] ?? 0),
      customdata: records.map((r) => [
        r.materialId ?? r.id,
        r.formula,
        r.formationEnergy,
        formatEnergyAboveHull(r.energyAboveHull),
        r.id,
      ]),
      hovertemplate: `<b>%{customdata[1]}</b><br>%{customdata[0]}<br>${messages.phaseDiagram.formationEnergyLabel}: %{customdata[2]:.3f} ${energyUnit}<br>${messages.phaseDiagram.energyAboveHullLabel}: %{customdata[3]} ${energyUnit}<extra></extra>`,
      marker: {
        color: isStable ? color : theme.surface,
        size: isStable ? 8 : 6,
        symbol: 'circle',
        line: {
          color: isStable ? theme.surface : color,
          width: isStable ? 1.2 : 2,
        },
      },
      cliponaxis: false,
      showlegend: false,
    });
  }

  if (selectedId) {
    const selectedEntry = visibleEntries.find(
      ({ point }) => point.id === selectedId || point.materialId === selectedId,
    );
    if (selectedEntry) {
      const selected = selectedEntry.point;
      traces.push({
        type: 'scatterternary',
        mode: 'markers',
        name: '',
        a: [selected.fractions[0] ?? 0],
        b: [selected.fractions[1] ?? 0],
        c: [selected.fractions[2] ?? 0],
        hoverinfo: 'skip',
        showlegend: false,
        marker: {
          color: theme.phaseSelection,
          size: selectedEntry.effectiveStatus === 'stable' ? 14 : 12,
          symbol: 'circle-open',
          line: { color: theme.phaseSelection, width: 2.5 },
        },
        cliponaxis: false,
      });
    }
  }

  const axisStyle = (title: string) => ({
    title: { text: title, font: { size: 14, color: theme.ink } },
    min: 0,
    linewidth: 1.4,
    linecolor: theme.axis,
    gridcolor: theme.grid,
    tickfont: { size: 11, color: theme.inkMuted },
    tickformat: '.1f',
  });

  const layout: PlotlyLayout = {
    ...themeToPlotlyBaseLayout(theme),
    margin: { t: 42, r: 42, b: 36, l: 42 },
    hovermode: 'closest',
    showlegend: false,
    uirevision: data.elements.join('-'),
    ternary: {
      sum: 1,
      bgcolor: theme.plotBackground,
      aaxis: axisStyle(data.elements[0]),
      baxis: axisStyle(data.elements[1]),
      caxis: axisStyle(data.elements[2]),
    },
  };

  return {
    traces,
    layout,
    modules: ['scatterternary'],
  };
}
