import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import { PlotlyHost, type PlotlyHostHandle } from '../../../core/plotly';
import { ChartEmptyState, ChartShell, type MatsciVizIcons } from '../../../primitives';
import { useMatsciViz } from '../../../provider/MatsciVizProvider';
import type { MatsciVizLocalOverrides } from '../../../provider/types';
import {
  validateMulticomponentPhaseDiagramData,
  type TernaryPhaseDiagramData,
} from '../../../schemas/phaseDiagram';
import { warnInvalidSchema } from '../../../schemas/validation';
import {
  DEFAULT_PHASE_STATUS_VISIBILITY,
  usePhaseDiagramSync,
  type PhaseStatusKey,
  type PhaseStatusVisibility,
} from '../../../sync/PhaseDiagramSyncProvider';
import { MetastableThresholdEditor, PhaseStatusLegend } from '../shared/phaseDiagramControls';
import { extractClickedPhaseId } from './binaryPhasePlotBuilder';
import { buildTernary2DPlot } from './ternary2dPlotBuilder';

// @agent-extract-start:ternary-2d-phase-props
export interface TernaryPhaseDiagram2DProps extends MatsciVizLocalOverrides {
  data: TernaryPhaseDiagramData | null | undefined;
  title?: ReactNode;
  subtitle?: ReactNode;
  height?: number | string;
  bare?: boolean;
  showControls?: boolean;
  showStatusLegend?: boolean;
  showThresholdControl?: boolean;
  showFacetFill?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onHoverChange?: (id: string | null) => void;
  visibleStatuses?: PhaseStatusVisibility;
  onVisibleStatusesChange?: (next: PhaseStatusVisibility) => void;
  metastableThresholdMev?: number;
  onMetastableThresholdMevChange?: (mev: number) => void;
  toolbarSlot?: ReactNode;
  headerExtra?: ReactNode;
  icons?: Partial<MatsciVizIcons>;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<PlotlyHostHandle>;
}
// @agent-extract-end:ternary-2d-phase-props

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === 'function') ref(value);
  else if (ref && 'current' in ref) {
    (ref as { current: T | null }).current = value;
  }
}

export function TernaryPhaseDiagram2D({
  data,
  title,
  subtitle,
  height = 460,
  bare = false,
  showControls = true,
  showStatusLegend = true,
  showThresholdControl = false,
  showFacetFill = true,
  selectedId: controlledSelectedId,
  onSelect,
  onHoverChange,
  visibleStatuses: controlledStatuses,
  onVisibleStatusesChange,
  metastableThresholdMev: controlledThreshold,
  onMetastableThresholdMevChange,
  toolbarSlot,
  headerExtra,
  icons,
  locale,
  theme,
  texts,
  plotly,
  className,
  style,
  ref,
}: TernaryPhaseDiagram2DProps) {
  const viz = useMatsciViz({ locale, theme, texts, plotly });
  const sync = usePhaseDiagramSync();
  const hostRef = useRef<PlotlyHostHandle | null>(null);

  const [localSelectedId, setLocalSelectedId] = useState<string | null>(null);
  const [localStatuses, setLocalStatuses] = useState<PhaseStatusVisibility>(
    DEFAULT_PHASE_STATUS_VISIBILITY,
  );
  const [localThreshold, setLocalThreshold] = useState<number>(
    () => data?.metastableThresholdMev ?? 50,
  );

  useEffect(() => {
    if (data) {
      warnInvalidSchema('TernaryPhaseDiagram2D', validateMulticomponentPhaseDiagramData(data));
    }
  }, [data]);

  const selectedId =
    controlledSelectedId !== undefined
      ? controlledSelectedId
      : (sync?.selectedId ?? localSelectedId);
  const visibleStatuses =
    controlledStatuses !== undefined
      ? controlledStatuses
      : (sync?.visibleStatuses ?? localStatuses);
  const thresholdMev =
    controlledThreshold !== undefined
      ? controlledThreshold
      : (sync?.metastableThresholdMev ?? data?.metastableThresholdMev ?? localThreshold);

  const commitSelect = useCallback(
    (id: string | null) => {
      if (controlledSelectedId === undefined) {
        if (sync) sync.setSelectedId(id);
        else setLocalSelectedId(id);
      }
      onSelect?.(id);
    },
    [controlledSelectedId, onSelect, sync],
  );

  const commitStatuses = useCallback(
    (next: PhaseStatusVisibility) => {
      if (!next.stable && !next.metastable && !next.other) return;
      if (controlledStatuses === undefined) {
        if (sync) sync.setVisibleStatuses(next);
        else setLocalStatuses(next);
      }
      onVisibleStatusesChange?.(next);
    },
    [controlledStatuses, onVisibleStatusesChange, sync],
  );

  const toggleStatus = useCallback(
    (status: PhaseStatusKey) => {
      commitStatuses({ ...visibleStatuses, [status]: !visibleStatuses[status] });
    },
    [commitStatuses, visibleStatuses],
  );

  const commitThreshold = useCallback(
    (mev: number) => {
      if (controlledThreshold === undefined) {
        if (sync) sync.setMetastableThresholdMev(mev);
        else setLocalThreshold(mev);
      }
      onMetastableThresholdMevChange?.(mev);
    },
    [controlledThreshold, onMetastableThresholdMevChange, sync],
  );

  const built = useMemo(
    () =>
      buildTernary2DPlot({
        data,
        theme: viz.theme,
        messages: viz.messages,
        visibleStatuses,
        selectedId,
        metastableThresholdMev: thresholdMev,
        showFacetFill,
      }),
    [data, viz.theme, viz.messages, visibleStatuses, selectedId, thresholdMev, showFacetFill],
  );

  const handleClick = useCallback(
    (event: Record<string, unknown>) => {
      const clickedId = extractClickedPhaseId(event);
      if (clickedId) {
        commitSelect(clickedId === selectedId ? null : clickedId);
      }
    },
    [commitSelect, selectedId],
  );

  const handleHover = useCallback(
    (event: Record<string, unknown>) => {
      const id = extractClickedPhaseId(event);
      if (sync) sync.setHoveredId(id);
      onHoverChange?.(id);
    },
    [onHoverChange, sync],
  );

  const handleUnhover = useCallback(() => {
    if (sync) sync.setHoveredId(null);
    onHoverChange?.(null);
  }, [onHoverChange, sync]);

  const setMergedRef = useCallback(
    (handle: PlotlyHostHandle | null) => {
      hostRef.current = handle;
      assignRef(ref, handle);
    },
    [ref],
  );

  const hasData = Boolean(data && data.points.length > 0);
  const systemTitle = data
    ? `${data.elements.join('–')} ${viz.messages.phaseDiagram.ternary2dTitle}`
    : viz.messages.phaseDiagram.ternary2dTitle;

  return (
    <ChartShell
      title={title ?? (bare ? undefined : systemTitle)}
      subtitle={subtitle}
      bare={bare}
      height={height}
      showControls={showControls}
      toolbarSlot={toolbarSlot}
      icons={icons}
      locale={locale}
      theme={theme}
      texts={texts}
      plotly={plotly}
      className={className}
      style={style}
      onResetView={hasData ? () => void hostRef.current?.resetZoom() : undefined}
      onExportPng={
        hasData
          ? () => void hostRef.current?.exportPng({ filename: 'ternary-phase-diagram-2d.png' })
          : undefined
      }
      onExportSvg={
        hasData
          ? () => void hostRef.current?.exportSvg({ filename: 'ternary-phase-diagram-2d.svg' })
          : undefined
      }
      headerExtra={
        <>
          {hasData && showControls && showStatusLegend ? (
            <PhaseStatusLegend
              visibleStatuses={visibleStatuses}
              thresholdMev={thresholdMev}
              onToggleStatus={toggleStatus}
              theme={viz.theme}
              messages={viz.messages}
            />
          ) : null}
          {hasData && showControls && showThresholdControl ? (
            <MetastableThresholdEditor
              valueMev={thresholdMev}
              onChangeMev={commitThreshold}
              messages={viz.messages}
            />
          ) : null}
          {headerExtra}
        </>
      }
      footer={hasData && !bare ? <span>{viz.messages.common.zoomHint}</span> : undefined}
    >
      {hasData ? (
        <PlotlyHost
          ref={setMergedRef}
          data={built.traces}
          layout={built.layout}
          modules={built.modules}
          plotly={viz.plotly}
          onClick={handleClick}
          onHover={sync || onHoverChange ? handleHover : undefined}
          onUnhover={sync || onHoverChange ? handleUnhover : undefined}
        />
      ) : (
        <ChartEmptyState />
      )}
    </ChartShell>
  );
}
