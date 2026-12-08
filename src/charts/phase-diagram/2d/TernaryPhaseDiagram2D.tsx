import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import { assignRef } from '../../../core/domUtils';
import { PlotlyHost, type PlotlyHostHandle } from '../../../core/plotly';
import { extractClickedPhaseId } from '../../../core/plotly/plotlyEvents';
import { ChartEmptyState, ChartShell, type MatsciPlotIcons } from '../../../primitives';
import { useMatsciPlot } from '../../../provider/MatsciPlotProvider';
import type { MatsciPlotLocalOverrides } from '../../../provider/types';
import {
  validateMulticomponentPhaseDiagramData,
  type TernaryPhaseDiagramData,
} from '../../../schemas/phaseDiagram';
import { warnInvalidSchema } from '../../../schemas/validation';
import type { PhaseStatusVisibility } from '../../../sync/PhaseDiagramSyncProvider';
import {
  MetastableThresholdEditor,
  PhaseStatusLegend,
  usePhaseDiagramControlsState,
} from '../shared/phaseDiagramControls';
import { buildTernary2DPlot } from './ternary2dPlotBuilder';

// @agent-extract-start:ternary-2d-phase-props
export interface TernaryPhaseDiagram2DProps extends MatsciPlotLocalOverrides {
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
  icons?: Partial<MatsciPlotIcons>;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<PlotlyHostHandle>;
}
// @agent-extract-end:ternary-2d-phase-props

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
  const plotCtx = useMatsciPlot({ locale, theme, texts, plotly });
  const {
    sync,
    selectedId,
    visibleStatuses,
    thresholdMev,
    commitSelect,
    toggleStatus,
    commitThreshold,
  } = usePhaseDiagramControlsState({
    dataThresholdMev: data?.metastableThresholdMev,
    selectedId: controlledSelectedId,
    onSelect,
    visibleStatuses: controlledStatuses,
    onVisibleStatusesChange,
    metastableThresholdMev: controlledThreshold,
    onMetastableThresholdMevChange,
  });
  const hostRef = useRef<PlotlyHostHandle | null>(null);

  useEffect(() => {
    if (data) {
      warnInvalidSchema('TernaryPhaseDiagram2D', () =>
        validateMulticomponentPhaseDiagramData(data),
      );
    }
  }, [data]);

  const built = useMemo(
    () =>
      buildTernary2DPlot({
        data,
        theme: plotCtx.theme,
        messages: plotCtx.messages,
        visibleStatuses,
        selectedId,
        metastableThresholdMev: thresholdMev,
        showFacetFill,
      }),
    [
      data,
      plotCtx.theme,
      plotCtx.messages,
      visibleStatuses,
      selectedId,
      thresholdMev,
      showFacetFill,
    ],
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
      sync?.setHoveredId(id);
      onHoverChange?.(id);
    },
    [onHoverChange, sync],
  );

  const handleUnhover = useCallback(() => {
    sync?.setHoveredId(null);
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
    ? `${data.elements.join('–')} ${plotCtx.messages.phaseDiagram.ternary2dTitle}`
    : plotCtx.messages.phaseDiagram.ternary2dTitle;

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
              theme={plotCtx.theme}
              messages={plotCtx.messages}
            />
          ) : null}
          {hasData && showControls && showThresholdControl ? (
            <MetastableThresholdEditor
              valueMev={thresholdMev}
              onChangeMev={commitThreshold}
              messages={plotCtx.messages}
            />
          ) : null}
          {headerExtra}
        </>
      }
      footer={hasData && !bare ? <span>{plotCtx.messages.common.zoomHint}</span> : undefined}
    >
      {hasData ? (
        <PlotlyHost
          ref={setMergedRef}
          data={built.traces}
          layout={built.layout}
          modules={built.modules}
          plotly={plotCtx.plotly}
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
