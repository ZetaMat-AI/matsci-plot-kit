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
  SegmentedControl,
  type MatsciPlotIcons,
} from '../../primitives';
import { useMatsciPlot } from '../../provider/MatsciPlotProvider';
import type { MatsciPlotLocalOverrides } from '../../provider/types';
import {
  validatePhononDosData,
  type PhononDosData,
  type PhononFrequencyUnit,
} from '../../schemas/phonon';
import { warnInvalidSchema } from '../../schemas/validation';
import { useEnergyRangeSync, type NumericRange } from '../../sync/EnergyRangeSyncProvider';
import { buildPhononPlot } from './phononPlotBuilder';

// @agent-extract-start:phonon-dos-chart-props
export interface PhononDosChartProps extends MatsciPlotLocalOverrides {
  data: PhononDosData | null | undefined;
  title?: ReactNode;
  subtitle?: ReactNode;
  height?: number | string;
  bare?: boolean;
  bordered?: boolean;
  loading?: boolean;
  allowFullscreen?: boolean;
  showControls?: boolean;
  showUnitToggle?: boolean;
  /** Render Y-axis ticks & title. Set false when placed flush to the right of a linked PhononBandChart. */
  showYAxisLabels?: boolean;
  unit?: PhononFrequencyUnit;
  defaultUnit?: PhononFrequencyUnit;
  onUnitChange?: (unit: PhononFrequencyUnit) => void;
  yRange?: NumericRange | null;
  onYRangeChange?: (range: NumericRange | null) => void;
  hoverFrequency?: number | null;
  onHoverFrequencyChange?: (frequency: number | null) => void;
  onError?: (error: Error) => void;
  toolbarSlot?: ReactNode;
  headerExtra?: ReactNode;
  icons?: Partial<MatsciPlotIcons>;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<PlotlyHostHandle>;
}
// @agent-extract-end:phonon-dos-chart-props

export function PhononDosChart({
  data,
  title,
  subtitle,
  height = 380,
  bare = false,
  bordered = false,
  loading = false,
  allowFullscreen = true,
  showControls = true,
  showUnitToggle = true,
  showYAxisLabels = true,
  unit: controlledUnit,
  defaultUnit,
  onUnitChange,
  yRange: controlledYRange,
  onYRangeChange,
  hoverFrequency: controlledHover,
  onHoverFrequencyChange,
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
}: PhononDosChartProps) {
  const plotCtx = useMatsciPlot({ locale, theme, texts, plotly });
  const sync = useEnergyRangeSync();
  const hostRef = useRef<PlotlyHostHandle | null>(null);
  const userToggledUnitRef = useRef(false);
  const [localUnit, setLocalUnit] = useState<PhononFrequencyUnit>(
    () => defaultUnit ?? data?.unit ?? 'THz',
  );
  const [localYRange, setLocalYRange] = useState<NumericRange | null>(null);
  const [resetRevision, setResetRevision] = useState(0);

  useEffect(() => {
    if (data) {
      warnInvalidSchema('PhononDosChart', () => validatePhononDosData(data));
    }
  }, [data]);

  const prevDataRef = useRef(data);
  useEffect(() => {
    if (prevDataRef.current !== data) {
      prevDataRef.current = data;
      setLocalYRange(null);
      if (!userToggledUnitRef.current && defaultUnit === undefined && data?.unit) {
        setLocalUnit(data.unit);
      }
    }
  }, [data, defaultUnit]);

  const activeUnit = controlledUnit ?? sync?.frequencyUnit ?? localUnit;
  const activeYRange =
    controlledYRange !== undefined ? controlledYRange : (sync?.yRange ?? localYRange);
  const activeHover = controlledHover !== undefined ? controlledHover : (sync?.hoverEnergy ?? null);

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

  const handleUnitChange = useCallback(
    (nextUnit: PhononFrequencyUnit) => {
      userToggledUnitRef.current = true;
      if (controlledUnit === undefined) {
        if (sync) {
          sync.setFrequencyUnit(nextUnit);
        } else {
          setLocalUnit(nextUnit);
          commitYRange(null);
        }
      } else {
        commitYRange(null);
      }
      onUnitChange?.(nextUnit);
    },
    [commitYRange, controlledUnit, onUnitChange, sync],
  );

  const commitHover = useCallback(
    (next: number | null) => {
      if (controlledHover === undefined) sync?.setHoverEnergy(next);
      onHoverFrequencyChange?.(next);
    },
    [controlledHover, onHoverFrequencyChange, sync],
  );

  const built = useMemo(
    () =>
      buildPhononPlot({
        dos: data,
        unit: activeUnit,
        theme: plotCtx.theme,
        messages: plotCtx.messages,
        yRange: activeYRange,
        showYAxisLabels,
      }),
    [data, activeUnit, plotCtx.theme, plotCtx.messages, activeYRange, showYAxisLabels],
  );

  const hasData = Boolean(data && data.frequencies.length > 0 && data.series.length > 0);
  usePlotlyHoverShape(
    hostRef,
    built.baseShapes,
    { axis: 'y', value: activeHover, color: plotCtx.theme.accent },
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
      if (y !== null) commitHover(y);
    },
    [commitHover],
  );

  const handleUnhover = useCallback(() => {
    commitHover(null);
  }, [commitHover]);

  const setMergedRef = useCallback(
    (handle: PlotlyHostHandle | null) => {
      hostRef.current = handle;
      assignRef(ref, handle);
    },
    [ref],
  );

  return (
    <ChartShell
      title={title ?? (bare ? undefined : plotCtx.messages.phonon.dosTitle)}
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
        hasData ? () => void hostRef.current?.exportPng({ filename: 'phonon-dos.png' }) : undefined
      }
      onExportSvg={
        hasData ? () => void hostRef.current?.exportSvg({ filename: 'phonon-dos.svg' }) : undefined
      }
      headerExtra={
        <>
          {hasData && showControls && showUnitToggle ? (
            <SegmentedControl<PhononFrequencyUnit>
              ariaLabel={plotCtx.messages.phonon.unitLabel}
              value={activeUnit}
              onChange={handleUnitChange}
              options={[
                { value: 'THz', label: plotCtx.messages.phonon.unitThz },
                { value: 'cm-1', label: plotCtx.messages.phonon.unitCm1 },
              ]}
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
          onHover={sync || onHoverFrequencyChange ? handleHover : undefined}
          onUnhover={sync || onHoverFrequencyChange ? handleUnhover : undefined}
          onError={onError}
        />
      ) : (
        <ChartEmptyState />
      )}
    </ChartShell>
  );
}
