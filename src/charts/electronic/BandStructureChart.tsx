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
import { validateBandStructureData, type BandStructureData } from '../../schemas/electronic';
import { warnInvalidSchema } from '../../schemas/validation';
import { useEnergyRangeSync, type NumericRange } from '../../sync/EnergyRangeSyncProvider';
import {
  buildElectronicPlot,
  extractHoverYValue,
  extractRelayoutYRange,
  getElectronicBandLegendItems,
  type ElectronicBandChannelKey,
} from './electronicPlotBuilder';

// @agent-extract-start:band-chart-props
export interface BandStructureChartProps extends MatsciVizLocalOverrides {
  data: BandStructureData | null | undefined;
  title?: ReactNode;
  subtitle?: ReactNode;
  height?: number | string;
  bare?: boolean;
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
  webglThreshold?: number;
  toolbarSlot?: ReactNode;
  headerExtra?: ReactNode;
  icons?: Partial<MatsciVizIcons>;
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
  showControls = true,
  showEnergyRangeInput = true,
  showBandEdgeMarkers = true,
  showFermiLine = true,
  yRange: controlledYRange,
  onYRangeChange,
  hoverEnergy: controlledHoverEnergy,
  onHoverEnergyChange,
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
  const viz = useMatsciViz({ locale, theme, texts, plotly });
  const sync = useEnergyRangeSync();
  const hostRef = useRef<PlotlyHostHandle | null>(null);
  const [localYRange, setLocalYRange] = useState<NumericRange | null>(null);
  const [hiddenChannels, setHiddenChannels] = useState<ReadonlySet<ElectronicBandChannelKey>>(
    () => new Set(),
  );

  useEffect(() => {
    if (data) {
      warnInvalidSchema('BandStructureChart', validateBandStructureData(data));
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
        theme: viz.theme,
        messages: viz.messages,
        yRange: activeYRange,
        hoverEnergy: activeHoverEnergy,
        hiddenChannels,
        showBandEdgeMarkers,
        showFermiLine,
        webglThreshold,
      }),
    [
      data,
      viz.theme,
      viz.messages,
      activeYRange,
      activeHoverEnergy,
      hiddenChannels,
      showBandEdgeMarkers,
      showFermiLine,
      webglThreshold,
    ],
  );

  const legendItems = useMemo(
    () => getElectronicBandLegendItems(data, viz.theme, viz.messages),
    [data, viz.theme, viz.messages],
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
      if (typeof ref === 'function') ref(handle);
      else if (ref && 'current' in ref) {
        (ref as { current: PlotlyHostHandle | null }).current = handle;
      }
    },
    [ref],
  );

  const hasData = Boolean(data && data.kDistances.length > 0 && data.series.length > 0);
  const displayedRange = activeYRange ?? built.defaultYRange;

  return (
    <ChartShell
      title={title ?? (bare ? undefined : viz.messages.electronic.bandTitle)}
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
          {hasData && legendItems.length > 1 ? (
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
          onHover={sync || onHoverEnergyChange ? handleHover : undefined}
          onUnhover={sync || onHoverEnergyChange ? handleUnhover : undefined}
        />
      ) : (
        <ChartEmptyState />
      )}
    </ChartShell>
  );
}
