import { computeBinaryLowerConvexHull } from '../../../adapters/math';
import {
  shouldUseScatterGl,
  type PlotlyLayout,
  type PlotlyTrace,
  type PlotlyTraceModule,
} from '../../../core/plotly';
import { formatMessage } from '../../../i18n/registry';
import type { MatsciPlotMessages } from '../../../i18n/types';
import type {
  BinaryHullSegment,
  BinaryPhaseDiagramData,
  BinaryPhasePoint,
} from '../../../schemas/phaseDiagram';
import type { NumericRange } from '../../../sync/EnergyRangeSyncProvider';
import type { PhaseStatusKey, PhaseStatusVisibility } from '../../../sync/PhaseDiagramSyncProvider';
import { themeToPlotlyBaseLayout } from '../../../theme/resolveTheme';
import type { MatsciPlotThemeTokens } from '../../../theme/types';
import {
  classifyPhasePointStatus,
  computeAutoPhaseEnergyRange,
  formatEnergyAboveHull,
  getPhaseStatusColor,
  getPhaseStatusLabel,
} from '../shared/phaseDiagramControls';

const DRAW_ORDER: readonly PhaseStatusKey[] = ['other', 'metastable', 'stable'];

export interface BuildBinaryPhasePlotOptions {
  data: BinaryPhaseDiagramData | null | undefined;
  theme: MatsciPlotThemeTokens;
  messages: MatsciPlotMessages;
  visibleStatuses: PhaseStatusVisibility;
  selectedId?: string | null;
  energyRange?: NumericRange | null;
  metastableThresholdMev?: number;
  webglThreshold?: number;
}

export interface BuiltBinaryPhasePlot {
  traces: PlotlyTrace[];
  layout: PlotlyLayout;
  modules: PlotlyTraceModule[];
  defaultEnergyRange: NumericRange;
}

function buildHullPolyline(segments: readonly BinaryHullSegment[]): {
  x: Array<number | null>;
  y: Array<number | null>;
} {
  if (segments.length === 0) return { x: [], y: [] };
  const sorted = [...segments].sort(
    (a, b) => Math.min(a.startX, a.endX) - Math.min(b.startX, b.endX),
  );
  const x: Array<number | null> = [];
  const y: Array<number | null> = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const seg = sorted[i];
    const [x0, y0, x1, y1] =
      seg.startX <= seg.endX
        ? [seg.startX, seg.startEnergy, seg.endX, seg.endEnergy]
        : [seg.endX, seg.endEnergy, seg.startX, seg.startEnergy];
    if (i === 0) {
      x.push(x0, x1);
      y.push(y0, y1);
    } else {
      const lastX = x[x.length - 1];
      const lastY = y[y.length - 1];
      if (
        lastX !== null &&
        lastY !== null &&
        Math.abs(lastX - x0) < 1e-6 &&
        Math.abs(lastY - y0) < 1e-6
      ) {
        x.push(x1);
        y.push(y1);
      } else {
        x.push(null, x0, x1);
        y.push(null, y0, y1);
      }
    }
  }
  return { x, y };
}

export function buildBinaryPhasePlot({
  data,
  theme,
  messages,
  visibleStatuses,
  selectedId,
  energyRange,
  metastableThresholdMev,
  webglThreshold,
}: BuildBinaryPhasePlotOptions): BuiltBinaryPhasePlot {
  if (!data || data.points.length === 0) {
    return {
      traces: [],
      layout: themeToPlotlyBaseLayout(theme),
      modules: ['scatter'],
      defaultEnergyRange: [-1.5, 0.2],
    };
  }

  const thresholdMev = metastableThresholdMev ?? data.metastableThresholdMev ?? 50;
  const energyUnit = data.energyUnit ?? messages.phaseDiagram.energyUnit;
  const defaultEnergyRange = computeAutoPhaseEnergyRange(
    (function* () {
      for (const pt of data.points) yield pt.formationEnergy;
    })(),
  );
  const activeEnergyRange = energyRange ?? defaultEnergyRange;

  const classifiedPoints = data.points.map((pt) => ({
    point: pt,
    effectiveStatus: classifyPhasePointStatus(pt, thresholdMev),
  }));
  const visibleEntries = classifiedPoints.filter((entry) => visibleStatuses[entry.effectiveStatus]);
  const useGl = shouldUseScatterGl(visibleEntries.length, webglThreshold);
  const traceType = useGl ? 'scattergl' : 'scatter';
  const traces: PlotlyTrace[] = [];

  const hullSegments =
    data.hullSegments && data.hullSegments.length > 0
      ? data.hullSegments
      : computeBinaryLowerConvexHull(data.points);
  const hullLine = buildHullPolyline(hullSegments);
  if (hullLine.x.length > 1) {
    traces.push({
      type: traceType,
      mode: 'lines',
      name: 'Hull',
      x: hullLine.x,
      y: hullLine.y,
      line: { color: theme.phaseHull, width: 2 },
      hoverinfo: 'skip',
      showlegend: false,
      connectgaps: false,
    });
  }

  const byStatus: Record<PhaseStatusKey, BinaryPhasePoint[]> = {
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
      type: traceType,
      mode: 'markers',
      name: label,
      x: records.map((r) => r.composition),
      y: records.map((r) => r.formationEnergy),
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
        type: 'scatter',
        mode: 'markers',
        name: '',
        x: [selected.composition],
        y: [selected.formationEnergy],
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

  const xAxisElement = data.xAxisElement ?? data.elements[1];
  const leftElement = xAxisElement === data.elements[0] ? data.elements[1] : data.elements[0];
  const rightElement = xAxisElement;
  const xAxisTitle = formatMessage(messages.phaseDiagram.compositionAxis, {
    element: xAxisElement,
  });

  const layout: PlotlyLayout = {
    ...themeToPlotlyBaseLayout(theme),
    margin: { t: 18, r: 24, b: 50, l: 68 },
    hovermode: 'closest',
    dragmode: 'zoom',
    showlegend: false,
    uirevision: `${data.elements.join('-')}|${activeEnergyRange[0]}|${activeEnergyRange[1]}`,
    xaxis: {
      range: [-0.03, 1.03],
      tickmode: 'array',
      tickvals: [0, 0.25, 0.5, 0.75, 1],
      ticktext: [leftElement, '0.25', '0.50', '0.75', rightElement],
      showline: true,
      mirror: true,
      linecolor: theme.axis,
      gridcolor: theme.grid,
      tickfont: { color: theme.inkMuted, size: 12 },
      zeroline: false,
      title: { text: xAxisTitle, font: { size: 13, color: theme.ink } },
    },
    yaxis: {
      range: [activeEnergyRange[0], activeEnergyRange[1]],
      showline: true,
      mirror: true,
      linecolor: theme.axis,
      gridcolor: theme.grid,
      tickfont: { color: theme.inkMuted, size: 12 },
      zeroline: true,
      zerolinecolor: theme.zeroLine,
      zerolinewidth: 1.4,
      title: {
        text: messages.phaseDiagram.formationEnergyAxis,
        font: { size: 13, color: theme.ink },
      },
    },
  };

  return {
    traces,
    layout,
    modules: useGl ? ['scatter', 'scattergl'] : ['scatter'],
    defaultEnergyRange,
  };
}

export { extractClickedPhaseId } from '../../../core/plotly/plotlyEvents';
