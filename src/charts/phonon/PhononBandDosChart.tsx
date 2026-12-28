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
  SegmentedControl,
  type MatsciPlotIcons,
} from '../../primitives';
import { useMatsciPlot } from '../../provider/MatsciPlotProvider';
import type { MatsciPlotLocalOverrides } from '../../provider/types';
import {
  validatePhononDispersionData,
  validatePhononDosData,
  type PhononDispersionData,
  type PhononDosData,
  type PhononFrequencyUnit,
} from '../../schemas/phonon';
import { warnInvalidSchema } from '../../schemas/validation';
import { useEnergyRangeSync, type NumericRange } from '../../sync/EnergyRangeSyncProvider';
import { buildPhononPlot } from './phononPlotBuilder';

// @agent-extract-start:phonon-band-dos-chart-props
export interface PhononBandDosChartProps extends MatsciPlotLocalOverrides {
  dispersion?: PhononDispersionData | null;
  dos?: PhononDosData | null;
  title?: ReactNode;
  subtitle?: ReactNode;
  height?: number | string;
  bare?: boolean;
  bordered?: boolean;
  loading?: boolean;
  allowFullscreen?: boolean;
  showControls?: boolean;
  showUnitToggle?: boolean;
  unit?: PhononFrequencyUnit;
  defaultUnit?: PhononFrequencyUnit;
  onUnitChange?: (unit: PhononFrequencyUnit) => void;
  yRange?: NumericRange | null;
  onYRangeChange?: (range: NumericRange | null) => void;
  hoverFrequency?: number | null;
  onHoverFrequencyChange?: (frequency: number | null) => void;
  onError?: (error: Error) => void;
  webglThreshold?: number;
  toolbarSlot?: ReactNode;
  headerExtra?: ReactNode;
  icons?: Partial<MatsciPlotIcons>;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<PlotlyHostHandle>;
}
// @agent-extract-end:phonon-band-dos-chart-props

/**
 * Tightly coupled single-canvas Phonon Dispersion + Phonon DOS/PDOS chart
 * with in-place `THz <-> cm-1` unit scaling (never remounts Plotly).
 */
export function PhononBandDosChart({
  dispersion,
  dos,
  title,
  subtitle,
  height = 400,
  bare = false,
  bordered = false,
  loading = false,
  allowFullscreen = true,
  showControls = true,
  showUnitToggle = true,
  unit: controlledUnit,
  defaultUnit,
  onUnitChange,
  yRange: controlledYRange,
  onYRangeChange,
  hoverFrequency: controlledHover,
  onHoverFrequencyChange,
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
}: PhononBandDosChartProps) {
  const plotCtx = useMatsciPlot({ locale, theme, texts, plotly });
  const sync = useEnergyRangeSync();
  const hostRef = useRef<PlotlyHostHandle | null>(null);
  const [userUnit, setUserUnit] = useState<PhononFrequencyUnit | null>(null);
  const [localViewState, setLocalViewState] = useState<{
    disp: typeof dispersion;
    dos: typeof dos;
    yRange: NumericRange | null;
    xRange: NumericRange | null;
    hover: number | null;
  }>(() => ({ disp: dispersion, dos, yRange: null, xRange: null, hover: null }));
  const [resetRevision, setResetRevision] = useState(0);

  useEffect(() => {
    if (dispersion)
      warnInvalidSchema('PhononBandDosChart(dispersion)', () =>
        validatePhononDispersionData(dispersion),
      );
    if (dos) warnInvalidSchema('PhononBandDosChart(dos)', () => validatePhononDosData(dos));
  }, [dispersion, dos]);

  const isSameDataset = localViewState.disp === dispersion && localViewState.dos === dos;
  const localYRange = isSameDataset ? localViewState.yRange : null;
  const localXRange = isSameDataset ? localViewState.xRange : null;
  const localHover = isSameDataset ? localViewState.hover : null;

  const setLocalYRange = useCallback(
    (next: NumericRange | null) => {
      setLocalViewState((prev) => {
        const base =
          prev.disp === dispersion && prev.dos === dos
            ? prev
            : { disp: dispersion, dos, yRange: null, xRange: null, hover: null };
        return { ...base, yRange: next };
      });
    },
    [dispersion, dos],
  );

  const setLocalXRange = useCallback(
    (next: NumericRange | null) => {
      setLocalViewState((prev) => {
        const base =
          prev.disp === dispersion && prev.dos === dos
            ? prev
            : { disp: dispersion, dos, yRange: null, xRange: null, hover: null };
        return { ...base, xRange: next };
      });
    },
    [dispersion, dos],
  );

  const setLocalHover = useCallback(
    (next: number | null) => {
      setLocalViewState((prev) => {
        const base =
          prev.disp === dispersion && prev.dos === dos
            ? prev
            : { disp: dispersion, dos, yRange: null, xRange: null, hover: null };
        return { ...base, hover: next };
      });
    },
    [dispersion, dos],
  );

  const activeUnit =
    controlledUnit ??
    sync?.frequencyUnit ??
    userUnit ??
    defaultUnit ??
    dispersion?.unit ??
    dos?.unit ??
    'THz';
  const activeYRange =
    controlledYRange !== undefined ? controlledYRange : (sync?.yRange ?? localYRange);
  const activeHover =
    controlledHover !== undefined ? controlledHover : (sync?.hoverEnergy ?? localHover);

  const commitYRange = useCallback(
    (next: NumericRange | null) => {
      if (controlledYRange === undefined) {
        if (sync) sync.setYRange(next);
        else setLocalYRange(next);
      }
      onYRangeChange?.(next);
    },
    [controlledYRange, onYRangeChange, setLocalYRange, sync],
  );

  const commitHover = useCallback(
    (next: number | null) => {
      if (controlledHover === undefined) {
        if (sync) sync.setHoverEnergy(next);
        else setLocalHover(next);
      }
      onHoverFrequencyChange?.(next);
    },
    [controlledHover, onHoverFrequencyChange, setLocalHover, sync],
  );

  const handleUnitChange = useCallback(
    (nextUnit: PhononFrequencyUnit) => {
      setLocalXRange(null);
      if (controlledUnit === undefined) {
        if (sync) {
          sync.setFrequencyUnit(nextUnit);
        } else {
          setUserUnit(nextUnit);
          setLocalHover(null);
          commitYRange(null);
        }
      } else {
        setLocalHover(null);
        commitYRange(null);
      }
      onUnitChange?.(nextUnit);
    },
    [commitYRange, controlledUnit, onUnitChange, setLocalHover, setLocalXRange, sync],
  );

  const built = useMemo(
    () =>
      buildPhononPlot({
        dispersion,
        dos,
        unit: activeUnit,
        theme: plotCtx.theme,
        messages: plotCtx.messages,
        xRange: localXRange,
        yRange: activeYRange,
        webglThreshold,
      }),
    [
      dispersion,
      dos,
      activeUnit,
      plotCtx.theme,
      plotCtx.messages,
      localXRange,
      activeYRange,
      webglThreshold,
    ],
  );

  const hasDispersion = Boolean(
    dispersion && dispersion.qDistances.length > 0 && dispersion.branches.length > 0,
  );
  const hasDos = Boolean(dos && dos.frequencies.length > 0 && dos.series.length > 0);
  const hasData = hasDispersion || hasDos;

  usePlotlyHoverShape(
    hostRef,
    built.baseShapes,
    { axis: 'y', value: activeHover, color: plotCtx.theme.accent },
    hasData,
  );

  const handleReset = useCallback(() => {
    setLocalXRange(null);
    commitYRange(null);
    setResetRevision((r) => r + 1);
  }, [commitYRange, setLocalXRange]);

  const handleRelayout = useCallback(
    (event: Record<string, unknown>) => {
      const parsedY = extractRelayoutYRange(event, activeYRange ?? built.defaultYRange);
      const parsedX = hasDispersion ? extractRelayoutXRange(event) : null;
      if (parsedY === 'reset' || parsedX === 'reset') {
        handleReset();
        return;
      }
      if (parsedX) setLocalXRange(parsedX);
      if (parsedY) commitYRange(parsedY);
    },
    [activeYRange, built.defaultYRange, commitYRange, handleReset, hasDispersion, setLocalXRange],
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

  const defaultTitle =
    hasDispersion && hasDos
      ? plotCtx.messages.phonon.dispersionDosTitle
      : hasDispersion
        ? plotCtx.messages.phonon.dispersionTitle
        : plotCtx.messages.phonon.dosTitle;
  const enableHoverSync =
    (hasDispersion && hasDos) || Boolean(sync) || Boolean(onHoverFrequencyChange);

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
        hasData
          ? () => void hostRef.current?.exportPng({ filename: 'phonon-band-dos.png' })
          : undefined
      }
      onExportSvg={
        hasData
          ? () => void hostRef.current?.exportSvg({ filename: 'phonon-band-dos.svg' })
          : undefined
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
          onHover={enableHoverSync ? handleHover : undefined}
          onUnhover={enableHoverSync ? handleUnhover : undefined}
          onError={onError}
        />
      ) : (
        <ChartEmptyState />
      )}
    </ChartShell>
  );
}
