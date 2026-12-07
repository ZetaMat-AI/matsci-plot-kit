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
import {
  ChartEmptyState,
  ChartShell,
  RangeNumberInput,
  type MatsciVizIcons,
} from '../../../primitives';
import { useMatsciViz } from '../../../provider/MatsciVizProvider';
import type { MatsciVizLocalOverrides } from '../../../provider/types';
import {
  validateBinaryPhaseDiagramData,
  type BinaryPhaseDiagramData,
} from '../../../schemas/phaseDiagram';
import { warnInvalidSchema } from '../../../schemas/validation';
import type { NumericRange } from '../../../sync/EnergyRangeSyncProvider';
import {
  DEFAULT_PHASE_STATUS_VISIBILITY,
  usePhaseDiagramSync,
  type PhaseStatusKey,
  type PhaseStatusVisibility,
} from '../../../sync/PhaseDiagramSyncProvider';
import { MetastableThresholdEditor, PhaseStatusLegend } from '../shared/phaseDiagramControls';
import { buildBinaryPhasePlot, extractClickedPhaseId } from './binaryPhasePlotBuilder';

// @agent-extract-start:binary-phase-props
export interface BinaryPhaseDiagramProps extends MatsciVizLocalOverrides {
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
  hoveredId?: string | null;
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
  icons?: Partial<MatsciVizIcons>;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<PlotlyHostHandle>;
}
// @agent-extract-end:binary-phase-props

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === 'function') ref(value);
  else if (ref && 'current' in ref) {
    (ref as { current: T | null }).current = value;
  }
}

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
  const [localEnergyRange, setLocalEnergyRange] = useState<NumericRange | null>(null);

  useEffect(() => {
    if (data) {
      warnInvalidSchema('BinaryPhaseDiagram', validateBinaryPhaseDiagramData(data));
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
  const energyRange =
    controlledEnergyRange !== undefined
      ? controlledEnergyRange
      : (sync?.energyRange ?? localEnergyRange);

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

  const commitEnergyRange = useCallback(
    (range: NumericRange | null) => {
      if (controlledEnergyRange === undefined) {
        if (sync) sync.setEnergyRange(range);
        else setLocalEnergyRange(range);
      }
      onEnergyRangeChange?.(range);
    },
    [controlledEnergyRange, onEnergyRangeChange, sync],
  );

  const built = useMemo(
    () =>
      buildBinaryPhasePlot({
        data,
        theme: viz.theme,
        messages: viz.messages,
        visibleStatuses,
        selectedId,
        energyRange,
        metastableThresholdMev: thresholdMev,
        webglThreshold,
      }),
    [
      data,
      viz.theme,
      viz.messages,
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
    ? `${data.elements.join('–')} ${viz.messages.phaseDiagram.binaryTitle}`
    : viz.messages.phaseDiagram.binaryTitle;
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
          {hasData && showControls && showEnergyRangeControl ? (
            <RangeNumberInput
              label={viz.messages.phaseDiagram.formationEnergyLabel}
              value={displayedEnergyRange}
              onCommit={commitEnergyRange}
              step={0.1}
              minPlaceholder={viz.messages.common.min}
              maxPlaceholder={viz.messages.common.max}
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
