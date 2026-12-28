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
import { assignRef } from '../../core/domUtils';
import { PlotlyHost, type PlotlyHostHandle } from '../../core/plotly';
import {
  extractHoverYValue,
  extractRelayoutXRange,
  extractRelayoutYRange,
} from '../../core/plotly/plotlyEvents';
import { usePlotlyHoverShape } from '../../core/plotly/usePlotlyHoverShape';
import {
  ChartEmptyState,
  ChartShell,
  RangeNumberInput,
  type MatsciPlotIcons,
} from '../../primitives';
import { useMatsciPlot } from '../../provider/MatsciPlotProvider';
import type { MatsciPlotLocalOverrides } from '../../provider/types';
import { validateBandStructureData, type BandStructureData } from '../../schemas/electronic';
import { warnInvalidSchema } from '../../schemas/validation';
import { useEnergyRangeSync, type NumericRange } from '../../sync/EnergyRangeSyncProvider';
import { ElectronicBandLegendChips } from './ElectronicBandLegendChips';
import {
  buildElectronicPlot,
  getElectronicBandLegendItems,
  type ElectronicBandChannelKey,
} from './electronicPlotBuilder';

// @agent-extract-start:band-chart-props
export interface BandStructureChartProps extends MatsciPlotLocalOverrides {
  data: BandStructureData | null | undefined;
  title?: ReactNode;
  subtitle?: ReactNode;
  height?: number | string;
  bare?: boolean;
  bordered?: boolean;
  loading?: boolean;
  allowFullscreen?: boolean;
  showControls?: boolean;
  showEnergyRangeInput?: boolean;
  showBandEdgeMarkers?: boolean;
  showFermiLine?: boolean;
  /** Controlled Y-axis energy range [min, max] in eV. Syncs automatically with EnergyRangeSyncProvider when omitted. */
  yRange?: NumericRange | null;
  onYRangeChange?: (range: NumericRange | null) => void;
  /** Controlled hover energy line in eV. */
  hoverEnergy?: number | null;
  onHoverEnergyChange?: (energy: number | null) => void;
  onError?: (error: Error) => void;
  webglThreshold?: number;
  toolbarSlot?: ReactNode;
  headerExtra?: ReactNode;
  icons?: Partial<MatsciPlotIcons>;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<PlotlyHostHandle>;
}
// @agent-extract-end:band-chart-props

export function BandStructureChart({
  data,
  title,
  subtitle,
  height = 380,
  bare = false,
  bordered = false,
  loading = false,
  allowFullscreen = true,
  showControls = true,
  showEnergyRangeInput = true,
  showBandEdgeMarkers = true,
  showFermiLine = true,
  yRange: controlledYRange,
  onYRangeChange,
  hoverEnergy: controlledHoverEnergy,
  onHoverEnergyChange,
  onError,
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
}: BandStructureChartProps) {
  const plotCtx = useMatsciPlot({ locale, theme, texts, plotly });
  const sync = useEnergyRangeSync();
  const hostRef = useRef<PlotlyHostHandle | null>(null);
  const [localYRange, setLocalYRange] = useState<NumericRange | null>(null);
  const [localXRange, setLocalXRange] = useState<NumericRange | null>(null);
  const [resetRevision, setResetRevision] = useState(0);
  const [hiddenChannels, setHiddenChannels] = useState<ReadonlySet<ElectronicBandChannelKey>>(
    () => new Set(),
  );

  useEffect(() => {
    if (data) {
      warnInvalidSchema('BandStructureChart', () => validateBandStructureData(data));
    }
  }, [data]);

  const prevDataRef = useRef(data);
  useEffect(() => {
    if (prevDataRef.current !== data) {
      prevDataRef.current = data;
      setLocalYRange(null);
      setLocalXRange(null);
      setHiddenChannels((prev) => (prev.size === 0 ? prev : new Set()));
    }
  }, [data]);

  const activeYRange =
    controlledYRange !== undefined ? controlledYRange : (sync?.yRange ?? localYRange);
  const activeHoverEnergy =
    controlledHoverEnergy !== undefined ? controlledHoverEnergy : (sync?.hoverEnergy ?? null);

  const commitYRange = useCallback(
    (next: NumericRange | null) => {
      if (controlledYRange === undefined) {
        if (sync) sync.setYRange(next);
        else setLocalYRange(next);
      }
      onYRangeChange?.(next);
    },
    [controlledYRange, onYRangeChange, sync],
  );

  const commitHoverEnergy = useCallback(
    (next: number | null) => {
      if (controlledHoverEnergy === undefined) {
        sync?.setHoverEnergy(next);
      }
      onHoverEnergyChange?.(next);
    },
    [controlledHoverEnergy, onHoverEnergyChange, sync],
  );

  const built = useMemo(
    () =>
      buildElectronicPlot({
        band: data,
        theme: plotCtx.theme,
        messages: plotCtx.messages,
        xRange: localXRange,
        yRange: activeYRange,
        hiddenChannels,
        showBandEdgeMarkers,
        showFermiLine,
        webglThreshold,
      }),
    [
      data,
      plotCtx.theme,
      plotCtx.messages,
      localXRange,
      activeYRange,
      hiddenChannels,
      showBandEdgeMarkers,
      showFermiLine,
      webglThreshold,
    ],
  );

  const hasData = Boolean(data && data.kDistances.length > 0 && data.series.length > 0);
  usePlotlyHoverShape(
    hostRef,
    built.baseShapes,
    { axis: 'y', value: activeHoverEnergy, color: plotCtx.theme.accent },
    hasData,
  );

  const legendItems = useMemo(
    () => getElectronicBandLegendItems(data, plotCtx.theme, plotCtx.messages),
    [data, plotCtx.theme, plotCtx.messages],
  );

  const toggleChannel = useCallback((key: ElectronicBandChannelKey) => {
    setHiddenChannels((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const handleReset = useCallback(() => {
    setLocalXRange(null);
    commitYRange(null);
    setResetRevision((r) => r + 1);
  }, [commitYRange]);

  const handleRelayout = useCallback(
    (event: Record<string, unknown>) => {
      const parsedY = extractRelayoutYRange(event, activeYRange ?? built.defaultYRange);
      const parsedX = extractRelayoutXRange(event);
      if (parsedY === 'reset' || parsedX === 'reset') {
        handleReset();
        return;
      }
      if (parsedX) setLocalXRange(parsedX);
      if (parsedY) commitYRange(parsedY);
    },
    [activeYRange, built.defaultYRange, commitYRange, handleReset],
  );

  const handleHover = useCallback(
    (event: Record<string, unknown>) => {
      const y = extractHoverYValue(event);
      if (y !== null) commitHoverEnergy(y);
    },
    [commitHoverEnergy],
  );

  const handleUnhover = useCallback(() => {
    commitHoverEnergy(null);
  }, [commitHoverEnergy]);

  const setMergedRef = useCallback(
    (handle: PlotlyHostHandle | null) => {
      hostRef.current = handle;
      assignRef(ref, handle);
    },
    [ref],
  );

  const displayedRange = activeYRange ?? built.defaultYRange;

  return (
    <ChartShell
      title={title ?? (bare ? undefined : plotCtx.messages.electronic.bandTitle)}
      subtitle={subtitle}
      bare={bare}
      bordered={bordered}
      loading={loading}
      allowFullscreen={allowFullscreen}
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
      onResetView={hasData ? handleReset : undefined}
      onExportPng={
        hasData
          ? () => void hostRef.current?.exportPng({ filename: 'band-structure.png' })
          : undefined
      }
      onExportSvg={
        hasData
          ? () => void hostRef.current?.exportSvg({ filename: 'band-structure.svg' })
          : undefined
      }
      headerExtra={
        <>
          {hasData ? (
            <ElectronicBandLegendChips
              items={legendItems}
              hiddenChannels={hiddenChannels}
              onToggle={toggleChannel}
            />
          ) : null}
          {hasData && showControls && showEnergyRangeInput ? (
            <RangeNumberInput
              label={plotCtx.messages.electronic.energyRange}
              value={displayedRange}
              onCommit={commitYRange}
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
          revision={resetRevision}
          onRelayout={handleRelayout}
          onDoubleClick={handleReset}
          onHover={sync || onHoverEnergyChange ? handleHover : undefined}
          onUnhover={sync || onHoverEnergyChange ? handleUnhover : undefined}
          onError={onError}
        />
      ) : (
        <ChartEmptyState />
      )}
    </ChartShell>
  );
}
