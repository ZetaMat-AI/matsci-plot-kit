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
import { extractRelayoutYRange } from '../../core/plotly/plotlyEvents';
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
import { useEnergyRangeStableSync, type NumericRange } from '../../sync/EnergyRangeSyncProvider';
import { buildPhononPlot } from './phononPlotBuilder';

// @agent-extract-start:phonon-band-dos-chart-props
export interface PhononBandDosChartProps extends MatsciPlotLocalOverrides {
  dispersion?: PhononDispersionData | null;
  dos?: PhononDosData | null;
  title?: ReactNode;
  subtitle?: ReactNode;
  height?: number | string;
  bare?: boolean;
  showControls?: boolean;
  showUnitToggle?: boolean;
  unit?: PhononFrequencyUnit;
  defaultUnit?: PhononFrequencyUnit;
  onUnitChange?: (unit: PhononFrequencyUnit) => void;
  yRange?: NumericRange | null;
  onYRangeChange?: (range: NumericRange | null) => void;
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
  showControls = true,
  showUnitToggle = true,
  unit: controlledUnit,
  defaultUnit,
  onUnitChange,
  yRange: controlledYRange,
  onYRangeChange,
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
  const sync = useEnergyRangeStableSync();
  const hostRef = useRef<PlotlyHostHandle | null>(null);
  const [localUnit, setLocalUnit] = useState<PhononFrequencyUnit>(
    () => defaultUnit ?? dispersion?.unit ?? dos?.unit ?? 'THz',
  );
  const [localYRange, setLocalYRange] = useState<NumericRange | null>(null);

  useEffect(() => {
    if (dispersion)
      warnInvalidSchema('PhononBandDosChart(dispersion)', () =>
        validatePhononDispersionData(dispersion),
      );
    if (dos) warnInvalidSchema('PhononBandDosChart(dos)', () => validatePhononDosData(dos));
  }, [dispersion, dos]);

  const activeUnit = controlledUnit ?? sync?.frequencyUnit ?? localUnit;
  const activeYRange =
    controlledYRange !== undefined ? controlledYRange : (sync?.yRange ?? localYRange);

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

  const built = useMemo(
    () =>
      buildPhononPlot({
        dispersion,
        dos,
        unit: activeUnit,
        theme: plotCtx.theme,
        messages: plotCtx.messages,
        yRange: activeYRange,
        webglThreshold,
      }),
    [dispersion, dos, activeUnit, plotCtx.theme, plotCtx.messages, activeYRange, webglThreshold],
  );

  const handleRelayout = useCallback(
    (event: Record<string, unknown>) => {
      const parsed = extractRelayoutYRange(event);
      if (parsed === 'reset') commitYRange(null);
      else if (parsed) commitYRange(parsed);
    },
    [commitYRange],
  );

  const setMergedRef = useCallback(
    (handle: PlotlyHostHandle | null) => {
      hostRef.current = handle;
      assignRef(ref, handle);
    },
    [ref],
  );

  const hasDispersion = Boolean(
    dispersion && dispersion.qDistances.length > 0 && dispersion.branches.length > 0,
  );
  const hasDos = Boolean(dos && dos.frequencies.length > 0 && dos.series.length > 0);
  const hasData = hasDispersion || hasDos;

  const defaultTitle =
    hasDispersion && hasDos
      ? plotCtx.messages.phonon.dispersionDosTitle
      : hasDispersion
        ? plotCtx.messages.phonon.dispersionTitle
        : plotCtx.messages.phonon.dosTitle;

  return (
    <ChartShell
      title={title ?? (bare ? undefined : defaultTitle)}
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
              commitYRange(null);
              void hostRef.current?.resetZoom();
            }
          : undefined
      }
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
          onRelayout={handleRelayout}
          onDoubleClick={() => commitYRange(null)}
        />
      ) : (
        <ChartEmptyState />
      )}
    </ChartShell>
  );
}
