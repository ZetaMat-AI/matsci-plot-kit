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
import {
  ChartEmptyState,
  ChartShell,
  RangeNumberInput,
  type MatsciPlotIcons,
} from '../../../primitives';
import { useMatsciPlot } from '../../../provider/MatsciPlotProvider';
import type { MatsciPlotLocalOverrides } from '../../../provider/types';
import {
  validateBinaryPhaseDiagramData,
  type BinaryPhaseDiagramData,
} from '../../../schemas/phaseDiagram';
import { warnInvalidSchema } from '../../../schemas/validation';
import type { NumericRange } from '../../../sync/EnergyRangeSyncProvider';
import type { PhaseStatusVisibility } from '../../../sync/PhaseDiagramSyncProvider';
import {
  MetastableThresholdEditor,
  PhaseStatusLegend,
  usePhaseDiagramControlsState,
} from '../shared/phaseDiagramControls';
import { buildBinaryPhasePlot } from './binaryPhasePlotBuilder';

// @agent-extract-start:binary-phase-props
export interface BinaryPhaseDiagramProps extends MatsciPlotLocalOverrides {
  data: BinaryPhaseDiagramData | null | undefined;
  title?: ReactNode;
  subtitle?: ReactNode;
  height?: number | string;
  bare?: boolean;
  showControls?: boolean;
  showStatusLegend?: boolean;
  showEnergyRangeControl?: boolean;
  showThresholdControl?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onHoverChange?: (id: string | null) => void;
  visibleStatuses?: PhaseStatusVisibility;
  onVisibleStatusesChange?: (next: PhaseStatusVisibility) => void;
  metastableThresholdMev?: number;
  onMetastableThresholdMevChange?: (mev: number) => void;
  energyRange?: NumericRange | null;
  onEnergyRangeChange?: (range: NumericRange | null) => void;
  webglThreshold?: number;
  toolbarSlot?: ReactNode;
  headerExtra?: ReactNode;
  icons?: Partial<MatsciPlotIcons>;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<PlotlyHostHandle>;
}
// @agent-extract-end:binary-phase-props

export function BinaryPhaseDiagram({
  data,
  title,
  subtitle,
  height = 420,
  bare = false,
  showControls = true,
  showStatusLegend = true,
  showEnergyRangeControl = true,
  showThresholdControl = false,
  selectedId: controlledSelectedId,
  onSelect,
  onHoverChange,
  visibleStatuses: controlledStatuses,
  onVisibleStatusesChange,
  metastableThresholdMev: controlledThreshold,
  onMetastableThresholdMevChange,
  energyRange: controlledEnergyRange,
  onEnergyRangeChange,
  webglThreshold,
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
}: BinaryPhaseDiagramProps) {
  const plotCtx = useMatsciPlot({ locale, theme, texts, plotly });
  const {
    sync,
    selectedId,
    visibleStatuses,
    thresholdMev,
    energyRange,
    commitSelect,
    toggleStatus,
    commitThreshold,
    commitEnergyRange,
  } = usePhaseDiagramControlsState({
    dataThresholdMev: data?.metastableThresholdMev,
    selectedId: controlledSelectedId,
    onSelect,
    visibleStatuses: controlledStatuses,
    onVisibleStatusesChange,
    metastableThresholdMev: controlledThreshold,
    onMetastableThresholdMevChange,
    energyRange: controlledEnergyRange,
    onEnergyRangeChange,
  });
  const hostRef = useRef<PlotlyHostHandle | null>(null);

  useEffect(() => {
    if (data) {
      warnInvalidSchema('BinaryPhaseDiagram', () => validateBinaryPhaseDiagramData(data));
    }
  }, [data]);

  const built = useMemo(
    () =>
      buildBinaryPhasePlot({
        data,
        theme: plotCtx.theme,
        messages: plotCtx.messages,
        visibleStatuses,
        selectedId,
        energyRange,
        metastableThresholdMev: thresholdMev,
        webglThreshold,
      }),
    [
      data,
      plotCtx.theme,
      plotCtx.messages,
      visibleStatuses,
      selectedId,
      energyRange,
      thresholdMev,
      webglThreshold,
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
    ? `${data.elements.join('–')} ${plotCtx.messages.phaseDiagram.binaryTitle}`
    : plotCtx.messages.phaseDiagram.binaryTitle;
  const displayedEnergyRange = energyRange ?? built.defaultEnergyRange;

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
      onResetView={
        hasData
          ? () => {
              commitEnergyRange(null);
              void hostRef.current?.resetZoom();
            }
          : undefined
      }
      onExportPng={
        hasData
          ? () => void hostRef.current?.exportPng({ filename: 'binary-phase-diagram.png' })
          : undefined
      }
      onExportSvg={
        hasData
          ? () => void hostRef.current?.exportSvg({ filename: 'binary-phase-diagram.svg' })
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
          {hasData && showControls && showEnergyRangeControl ? (
            <RangeNumberInput
              label={plotCtx.messages.phaseDiagram.formationEnergyLabel}
              value={displayedEnergyRange}
              onCommit={commitEnergyRange}
              step={0.1}
              minPlaceholder={plotCtx.messages.common.min}
              maxPlaceholder={plotCtx.messages.common.max}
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
          onDoubleClick={() => commitEnergyRange(null)}
          onHover={sync || onHoverChange ? handleHover : undefined}
          onUnhover={sync || onHoverChange ? handleUnhover : undefined}
        />
      ) : (
        <ChartEmptyState />
      )}
    </ChartShell>
  );
}
