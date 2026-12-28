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
import { extractHoverYValue, extractRelayoutYRange } from '../../core/plotly/plotlyEvents';
import { usePlotlyHoverShape } from '../../core/plotly/usePlotlyHoverShape';
import {
  ChartEmptyState,
  ChartShell,
  RangeNumberInput,
  type MatsciPlotIcons,
} from '../../primitives';
import { useMatsciPlot } from '../../provider/MatsciPlotProvider';
import type { MatsciPlotLocalOverrides } from '../../provider/types';
import { validateDensityOfStatesData, type DensityOfStatesData } from '../../schemas/electronic';
import { warnInvalidSchema } from '../../schemas/validation';
import { useEnergyRangeSync, type NumericRange } from '../../sync/EnergyRangeSyncProvider';
import { buildElectronicPlot } from './electronicPlotBuilder';

// @agent-extract-start:dos-chart-props
export interface DensityOfStatesChartProps extends MatsciPlotLocalOverrides {
  data: DensityOfStatesData | null | undefined;
  title?: ReactNode;
  subtitle?: ReactNode;
  height?: number | string;
  bare?: boolean;
  bordered?: boolean;
  loading?: boolean;
  allowFullscreen?: boolean;
  showControls?: boolean;
  showEnergyRangeInput?: boolean;
  showFermiLine?: boolean;
  /** Render Y-axis ticks & title. Set false when placed flush to the right of a linked BandStructureChart. */
  showYAxisLabels?: boolean;
  /** Controlled Y-axis energy range [min, max] in eV. Syncs automatically with EnergyRangeSyncProvider when omitted. */
  yRange?: NumericRange | null;
  onYRangeChange?: (range: NumericRange | null) => void;
  hoverEnergy?: number | null;
  onHoverEnergyChange?: (energy: number | null) => void;
  onError?: (error: Error) => void;
  toolbarSlot?: ReactNode;
  headerExtra?: ReactNode;
  icons?: Partial<MatsciPlotIcons>;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<PlotlyHostHandle>;
}
// @agent-extract-end:dos-chart-props

export function DensityOfStatesChart({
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
  showFermiLine = true,
  showYAxisLabels = true,
  yRange: controlledYRange,
  onYRangeChange,
  hoverEnergy: controlledHoverEnergy,
  onHoverEnergyChange,
  onError,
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
}: DensityOfStatesChartProps) {
  const plotCtx = useMatsciPlot({ locale, theme, texts, plotly });
  const sync = useEnergyRangeSync();
  const hostRef = useRef<PlotlyHostHandle | null>(null);
  const [localYRange, setLocalYRange] = useState<NumericRange | null>(null);
  const [resetRevision, setResetRevision] = useState(0);

  useEffect(() => {
    if (data) {
      warnInvalidSchema('DensityOfStatesChart', () => validateDensityOfStatesData(data));
    }
  }, [data]);

  const prevDataRef = useRef(data);
  useEffect(() => {
    if (prevDataRef.current !== data) {
      prevDataRef.current = data;
      setLocalYRange(null);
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
        dos: data,
        theme: plotCtx.theme,
        messages: plotCtx.messages,
        yRange: activeYRange,
        showFermiLine,
        showYAxisLabels,
      }),
    [data, plotCtx.theme, plotCtx.messages, activeYRange, showFermiLine, showYAxisLabels],
  );

  const hasData = Boolean(data && data.energies.length > 0 && data.series.length > 0);
  usePlotlyHoverShape(
    hostRef,
    built.baseShapes,
    { axis: 'y', value: activeHoverEnergy, color: plotCtx.theme.accent },
    hasData,
  );

  const handleReset = useCallback(() => {
    commitYRange(null);
    setResetRevision((r) => r + 1);
  }, [commitYRange]);

  const handleRelayout = useCallback(
    (event: Record<string, unknown>) => {
      const parsed = extractRelayoutYRange(event, activeYRange ?? built.defaultYRange);
      if (parsed === 'reset') handleReset();
      else if (parsed) commitYRange(parsed);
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
      title={title ?? (bare ? undefined : plotCtx.messages.electronic.dosTitle)}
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
        hasData ? () => void hostRef.current?.exportPng({ filename: 'dos.png' }) : undefined
      }
      onExportSvg={
        hasData ? () => void hostRef.current?.exportSvg({ filename: 'dos.svg' }) : undefined
      }
      headerExtra={
        <>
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
