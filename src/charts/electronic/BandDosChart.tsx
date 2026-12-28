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
import {
  validateBandStructureData,
  validateDensityOfStatesData,
  type BandStructureData,
  type DensityOfStatesData,
} from '../../schemas/electronic';
import { warnInvalidSchema } from '../../schemas/validation';
import { useEnergyRangeSync, type NumericRange } from '../../sync/EnergyRangeSyncProvider';
import { ElectronicBandLegendChips } from './ElectronicBandLegendChips';
import {
  buildElectronicPlot,
  getElectronicBandLegendItems,
  type ElectronicBandChannelKey,
} from './electronicPlotBuilder';

// @agent-extract-start:band-dos-chart-props
export interface BandDosChartProps extends MatsciPlotLocalOverrides {
  band?: BandStructureData | null;
  dos?: DensityOfStatesData | null;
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
  yRange?: NumericRange | null;
  onYRangeChange?: (range: NumericRange | null) => void;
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
// @agent-extract-end:band-dos-chart-props

/**
 * Tightly coupled single-canvas Electronic Band Structure + Density of States chart
 * with pixel-aligned shared Y-axis (`yaxis2.matches = 'y'`) and dynamic DOS X-axis rescaling.
 */
export function BandDosChart({
  band,
  dos,
  title,
  subtitle,
  height = 400,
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
}: BandDosChartProps) {
  const plotCtx = useMatsciPlot({ locale, theme, texts, plotly });
  const sync = useEnergyRangeSync();
  const hostRef = useRef<PlotlyHostHandle | null>(null);
  const [localYRange, setLocalYRange] = useState<NumericRange | null>(null);
  const [localXRange, setLocalXRange] = useState<NumericRange | null>(null);
  const [localHoverEnergy, setLocalHoverEnergy] = useState<number | null>(null);
  const [resetRevision, setResetRevision] = useState(0);
  const [hiddenChannels, setHiddenChannels] = useState<ReadonlySet<ElectronicBandChannelKey>>(
    () => new Set(),
  );

  useEffect(() => {
    if (band) warnInvalidSchema('BandDosChart(band)', () => validateBandStructureData(band));
    if (dos) warnInvalidSchema('BandDosChart(dos)', () => validateDensityOfStatesData(dos));
  }, [band, dos]);

  // Reset local interactive view state when switching materials/datasets (skip initial mount)
  const prevDataRef = useRef({ band, dos });
  useEffect(() => {
    if (prevDataRef.current.band !== band || prevDataRef.current.dos !== dos) {
      prevDataRef.current = { band, dos };
      setLocalYRange(null);
      setLocalXRange(null);
      setLocalHoverEnergy(null);
      setHiddenChannels((prev) => (prev.size === 0 ? prev : new Set()));
    }
  }, [band, dos]);

  const activeYRange =
    controlledYRange !== undefined ? controlledYRange : (sync?.yRange ?? localYRange);
  const activeHoverEnergy =
    controlledHoverEnergy !== undefined
      ? controlledHoverEnergy
      : (sync?.hoverEnergy ?? localHoverEnergy);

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
        if (sync) sync.setHoverEnergy(next);
        else setLocalHoverEnergy(next);
      }
      onHoverEnergyChange?.(next);
    },
    [controlledHoverEnergy, onHoverEnergyChange, sync],
  );

  const built = useMemo(
    () =>
      buildElectronicPlot({
        band,
        dos,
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
      band,
      dos,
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

  const hasBand = Boolean(band && band.kDistances.length > 0 && band.series.length > 0);
  const hasDos = Boolean(dos && dos.energies.length > 0 && dos.series.length > 0);
  const hasData = hasBand || hasDos;
  const displayedRange = activeYRange ?? built.defaultYRange;

  usePlotlyHoverShape(
    hostRef,
    built.baseShapes,
    { axis: 'y', value: activeHoverEnergy, color: plotCtx.theme.accent },
    hasData,
  );

  const legendItems = useMemo(
    () => getElectronicBandLegendItems(band, plotCtx.theme, plotCtx.messages),
    [band, plotCtx.theme, plotCtx.messages],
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
      const parsedY = extractRelayoutYRange(event, displayedRange);
      const parsedX = hasBand ? extractRelayoutXRange(event) : null;
      if (parsedY === 'reset' || parsedX === 'reset') {
        handleReset();
        return;
      }
      if (parsedX) setLocalXRange(parsedX);
      if (parsedY) commitYRange(parsedY);
    },
    [commitYRange, displayedRange, handleReset, hasBand],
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

  const defaultTitle =
    hasBand && hasDos
      ? plotCtx.messages.electronic.bandDosTitle
      : hasBand
        ? plotCtx.messages.electronic.bandTitle
        : plotCtx.messages.electronic.dosTitle;

  return (
    <ChartShell
      title={title ?? (bare ? undefined : defaultTitle)}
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
        hasData ? () => void hostRef.current?.exportPng({ filename: 'band-dos.png' }) : undefined
      }
      onExportSvg={
        hasData ? () => void hostRef.current?.exportSvg({ filename: 'band-dos.svg' }) : undefined
      }
      headerExtra={
        <>
          {hasBand ? (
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
          onHover={
            hasBothOrSync(hasBand && hasDos, sync, onHoverEnergyChange) ? handleHover : undefined
          }
          onUnhover={
            hasBothOrSync(hasBand && hasDos, sync, onHoverEnergyChange) ? handleUnhover : undefined
          }
          onError={onError}
        />
      ) : (
        <ChartEmptyState />
      )}
    </ChartShell>
  );
}

function hasBothOrSync(hasBoth: boolean, sync: unknown, onHoverChange: unknown): boolean {
  return hasBoth || Boolean(sync) || Boolean(onHoverChange);
}
