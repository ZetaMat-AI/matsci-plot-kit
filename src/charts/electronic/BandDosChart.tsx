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
import { PlotlyHost, type PlotlyHostHandle } from '../../core/plotly';
import {
  ChartEmptyState,
  ChartShell,
  RangeNumberInput,
  type MatsciVizIcons,
} from '../../primitives';
import { useMatsciViz } from '../../provider/MatsciVizProvider';
import type { MatsciVizLocalOverrides } from '../../provider/types';
import {
  validateBandStructureData,
  validateDensityOfStatesData,
  type BandStructureData,
  type DensityOfStatesData,
} from '../../schemas/electronic';
import { warnInvalidSchema } from '../../schemas/validation';
import { useEnergyRangeSync, type NumericRange } from '../../sync/EnergyRangeSyncProvider';
import {
  buildElectronicPlot,
  extractRelayoutYRange,
  getElectronicBandLegendItems,
  type ElectronicBandChannelKey,
} from './electronicPlotBuilder';

// @agent-extract-start:band-dos-chart-props
export interface BandDosChartProps extends MatsciVizLocalOverrides {
  band?: BandStructureData | null;
  dos?: DensityOfStatesData | null;
  title?: ReactNode;
  subtitle?: ReactNode;
  height?: number | string;
  bare?: boolean;
  showControls?: boolean;
  showEnergyRangeInput?: boolean;
  showBandEdgeMarkers?: boolean;
  showFermiLine?: boolean;
  yRange?: NumericRange | null;
  onYRangeChange?: (range: NumericRange | null) => void;
  webglThreshold?: number;
  toolbarSlot?: ReactNode;
  headerExtra?: ReactNode;
  icons?: Partial<MatsciVizIcons>;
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
  showControls = true,
  showEnergyRangeInput = true,
  showBandEdgeMarkers = true,
  showFermiLine = true,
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
}: BandDosChartProps) {
  const viz = useMatsciViz({ locale, theme, texts, plotly });
  const sync = useEnergyRangeSync();
  const hostRef = useRef<PlotlyHostHandle | null>(null);
  const [localYRange, setLocalYRange] = useState<NumericRange | null>(null);
  const [hiddenChannels, setHiddenChannels] = useState<ReadonlySet<ElectronicBandChannelKey>>(
    () => new Set(),
  );

  useEffect(() => {
    if (band) warnInvalidSchema('BandDosChart(band)', validateBandStructureData(band));
    if (dos) warnInvalidSchema('BandDosChart(dos)', validateDensityOfStatesData(dos));
  }, [band, dos]);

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

  const built = useMemo(
    () =>
      buildElectronicPlot({
        band,
        dos,
        theme: viz.theme,
        messages: viz.messages,
        yRange: activeYRange,
        hiddenChannels,
        showBandEdgeMarkers,
        showFermiLine,
        webglThreshold,
      }),
    [
      band,
      dos,
      viz.theme,
      viz.messages,
      activeYRange,
      hiddenChannels,
      showBandEdgeMarkers,
      showFermiLine,
      webglThreshold,
    ],
  );

  const legendItems = useMemo(
    () => getElectronicBandLegendItems(band, viz.theme, viz.messages),
    [band, viz.theme, viz.messages],
  );

  const toggleChannel = useCallback((key: ElectronicBandChannelKey) => {
    setHiddenChannels((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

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
      if (typeof ref === 'function') ref(handle);
      else if (ref && 'current' in ref) {
        (ref as { current: PlotlyHostHandle | null }).current = handle;
      }
    },
    [ref],
  );

  const hasBand = Boolean(band && band.kDistances.length > 0 && band.series.length > 0);
  const hasDos = Boolean(dos && dos.energies.length > 0 && dos.series.length > 0);
  const hasData = hasBand || hasDos;
  const displayedRange = activeYRange ?? built.defaultYRange;

  const defaultTitle =
    hasBand && hasDos
      ? viz.messages.electronic.bandDosTitle
      : hasBand
        ? viz.messages.electronic.bandTitle
        : viz.messages.electronic.dosTitle;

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
        hasData ? () => void hostRef.current?.exportPng({ filename: 'band-dos.png' }) : undefined
      }
      onExportSvg={
        hasData ? () => void hostRef.current?.exportSvg({ filename: 'band-dos.svg' }) : undefined
      }
      headerExtra={
        <>
          {hasBand && legendItems.length > 1 ? (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
              {legendItems.map((item) => {
                const isHidden = hiddenChannels.has(item.key);
                return (
                  <button
                    key={item.key}
                    type="button"
                    data-slot="legend-chip"
                    data-active={isHidden ? 'false' : 'true'}
                    aria-pressed={!isHidden}
                    onClick={() => toggleChannel(item.key)}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 12,
                        height: 0,
                        borderTop: `2px ${item.dashed ? 'dashed' : 'solid'} ${item.color}`,
                      }}
                    />
                    {item.label}
                  </button>
                );
              })}
            </div>
          ) : null}
          {hasData && showControls && showEnergyRangeInput ? (
            <RangeNumberInput
              label={viz.messages.electronic.energyRange}
              value={displayedRange}
              onCommit={commitYRange}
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
          onRelayout={handleRelayout}
          onDoubleClick={() => commitYRange(null)}
        />
      ) : (
        <ChartEmptyState />
      )}
    </ChartShell>
  );
}
