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
import { extractHoverXValue, extractRelayoutXRange } from '../../core/plotly/plotlyEvents';
import { usePlotlyHoverShape } from '../../core/plotly/usePlotlyHoverShape';
import {
  ChartEmptyState,
  ChartShell,
  RangeNumberInput,
  SegmentedControl,
  ToolbarButton,
  type MatsciPlotIcons,
} from '../../primitives';
import { useMatsciPlot } from '../../provider/MatsciPlotProvider';
import type { MatsciPlotLocalOverrides } from '../../provider/types';
import { validateOpticalSpectrumData, type OpticalSpectrumData } from '../../schemas/optical';
import { warnInvalidSchema } from '../../schemas/validation';
import type { NumericRange } from '../../sync/EnergyRangeSyncProvider';
import {
  OpticalSyncProvider,
  useOpticalStableSync,
  useOpticalSync,
  type OpticalAxisUnit,
} from '../../sync/OpticalSyncProvider';
import {
  buildOpticalAbsorptionPlot,
  buildOpticalAnisotropyPlot,
  prepareOpticalPoints,
} from './opticalPlotBuilder';

// @agent-extract-start:optical-chart-props
export interface OpticalSingleChartProps extends MatsciPlotLocalOverrides {
  data: OpticalSpectrumData | null | undefined;
  title?: ReactNode;
  subtitle?: ReactNode;
  height?: number | string;
  bare?: boolean;
  showControls?: boolean;
  showAxisControls?: boolean;
  /** Controlled horizontal axis unit ('ev' | 'nm'). Syncs automatically with OpticalSyncProvider. */
  xUnit?: OpticalAxisUnit;
  defaultXUnit?: OpticalAxisUnit;
  onXUnitChange?: (unit: OpticalAxisUnit) => void;
  xRange?: NumericRange | null;
  onXRangeChange?: (range: NumericRange | null) => void;
  hoverX?: number | null;
  onHoverXChange?: (value: number | null) => void;
  webglThreshold?: number;
  toolbarSlot?: ReactNode;
  headerExtra?: ReactNode;
  icons?: Partial<MatsciPlotIcons>;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<PlotlyHostHandle>;
}
// @agent-extract-end:optical-chart-props

function useOpticalSingleChartState(
  props: OpticalSingleChartProps,
  variant: 'absorption' | 'anisotropy',
) {
  const {
    data,
    xUnit: controlledUnit,
    defaultXUnit = 'ev',
    onXUnitChange,
    xRange: controlledRange,
    onXRangeChange,
    hoverX: controlledHover,
    onHoverXChange,
    webglThreshold,
    locale,
    theme,
    texts,
    plotly,
    ref,
  } = props;

  const plotCtx = useMatsciPlot({ locale, theme, texts, plotly });
  const sync = useOpticalSync();
  const hostRef = useRef<PlotlyHostHandle | null>(null);
  const isSelfHoverRef = useRef(false);
  const [localUnit, setLocalUnit] = useState<OpticalAxisUnit>(defaultXUnit);
  const [localRange, setLocalRange] = useState<NumericRange | null>(null);
  const [resetRevision, setResetRevision] = useState(0);

  useEffect(() => {
    if (data) {
      warnInvalidSchema(
        variant === 'absorption' ? 'AbsorptionSpectrumChart' : 'OpticalAnisotropyChart',
        () => validateOpticalSpectrumData(data),
      );
    }
  }, [data, variant]);

  // Clear local X zoom range whenever dataset or controlled unit changes (skip initial mount)
  const activeUnit = controlledUnit ?? sync?.xUnit ?? localUnit;
  const prevOpticalDepsRef = useRef({ data, activeUnit });
  useEffect(() => {
    if (
      prevOpticalDepsRef.current.data !== data ||
      prevOpticalDepsRef.current.activeUnit !== activeUnit
    ) {
      prevOpticalDepsRef.current = { data, activeUnit };
      setLocalRange(null);
    }
  }, [data, activeUnit]);

  const activeXRange =
    controlledRange !== undefined ? controlledRange : (sync?.xRange ?? localRange);
  const activeHoverX = controlledHover !== undefined ? controlledHover : (sync?.hoverX ?? null);

  const commitUnit = useCallback(
    (next: OpticalAxisUnit) => {
      setLocalRange(null);
      if (controlledUnit === undefined) {
        if (sync) sync.setXUnit(next);
        else setLocalUnit(next);
      }
      onXUnitChange?.(next);
    },
    [controlledUnit, onXUnitChange, sync],
  );

  const commitRange = useCallback(
    (next: NumericRange | null) => {
      if (controlledRange === undefined) {
        if (sync) sync.setXRange(next);
        else setLocalRange(next);
      }
      onXRangeChange?.(next);
    },
    [controlledRange, onXRangeChange, sync],
  );

  const commitHoverX = useCallback(
    (next: number | null) => {
      if (controlledHover === undefined) sync?.setHoverX(next);
      onHoverXChange?.(next);
    },
    [controlledHover, onHoverXChange, sync],
  );

  const built = useMemo(
    () =>
      variant === 'absorption'
        ? buildOpticalAbsorptionPlot({
            data,
            unit: activeUnit,
            theme: plotCtx.theme,
            messages: plotCtx.messages,
            xRange: activeXRange,
            webglThreshold,
          })
        : buildOpticalAnisotropyPlot({
            data,
            unit: activeUnit,
            theme: plotCtx.theme,
            messages: plotCtx.messages,
            xRange: activeXRange,
            webglThreshold,
          }),
    [variant, data, activeUnit, plotCtx.theme, plotCtx.messages, activeXRange, webglThreshold],
  );

  const hasData = Boolean(built.prepared && built.traces.length > 0);
  // Suppress self-relayout on the hovered optical panel so Plotly's `x unified` tooltip never flickers,
  // while linked sibling panels receive the synchronized vertical crosshair smoothly.
  usePlotlyHoverShape(
    hostRef,
    built.baseShapes,
    { axis: 'x', value: activeHoverX, color: plotCtx.theme.accent, width: 1.25 },
    hasData,
    isSelfHoverRef,
  );

  const handleReset = useCallback(() => {
    commitRange(null);
    setResetRevision((r) => r + 1);
  }, [commitRange]);

  const handleRelayout = useCallback(
    (event: Record<string, unknown>) => {
      const parsed = extractRelayoutXRange(event);
      if (parsed === 'reset') handleReset();
      else if (parsed) commitRange(parsed);
    },
    [commitRange, handleReset],
  );

  const handleHover = useCallback(
    (event: Record<string, unknown>) => {
      const x = extractHoverXValue(event);
      if (x !== null) {
        isSelfHoverRef.current = true;
        commitHoverX(x);
      }
    },
    [commitHoverX],
  );

  const handleUnhover = useCallback(() => {
    isSelfHoverRef.current = false;
    commitHoverX(null);
  }, [commitHoverX]);

  const setMergedRef = useCallback(
    (handle: PlotlyHostHandle | null) => {
      hostRef.current = handle;
      assignRef(ref, handle);
    },
    [ref],
  );

  return {
    plotCtx,
    sync,
    hostRef,
    built,
    hasData,
    activeUnit,
    activeXRange,
    resetRevision,
    commitUnit,
    commitRange,
    handleReset,
    handleRelayout,
    handleHover,
    handleUnhover,
    setMergedRef,
  };
}

function OpticalSingleChartView({
  props,
  variant,
}: {
  props: OpticalSingleChartProps;
  variant: 'absorption' | 'anisotropy';
}) {
  const {
    title,
    subtitle,
    height = 360,
    bare = false,
    showControls = true,
    showAxisControls = true,
    toolbarSlot,
    headerExtra,
    icons,
    locale,
    theme,
    texts,
    plotly,
    className,
    style,
    onHoverXChange,
  } = props;

  const state = useOpticalSingleChartState(props, variant);
  const {
    plotCtx,
    sync,
    hostRef,
    built,
    hasData,
    activeUnit,
    activeXRange,
    commitUnit,
    commitRange,
  } = state;
  const prepared = built.prepared;
  const displayedRange = activeXRange ?? prepared?.defaultXRange ?? [0, 10];
  const hasWiderFullRange = Boolean(
    prepared &&
    (Math.abs(prepared.defaultXRange[0] - prepared.fullXRange[0]) > 1e-3 ||
      Math.abs(prepared.defaultXRange[1] - prepared.fullXRange[1]) > 1e-3),
  );
  const isFullRange = Boolean(
    prepared &&
    Math.abs(displayedRange[0] - prepared.fullXRange[0]) < 1e-3 &&
    Math.abs(displayedRange[1] - prepared.fullXRange[1]) < 1e-3,
  );

  const defaultTitle =
    variant === 'absorption'
      ? plotCtx.messages.optical.absorptionTitle
      : plotCtx.messages.optical.anisotropyTitle;
  const exportBase = variant === 'absorption' ? 'optical-absorption' : 'optical-anisotropy';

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
      onResetView={hasData ? state.handleReset : undefined}
      onExportPng={
        hasData
          ? () => void hostRef.current?.exportPng({ filename: `${exportBase}.png` })
          : undefined
      }
      onExportSvg={
        hasData
          ? () => void hostRef.current?.exportSvg({ filename: `${exportBase}.svg` })
          : undefined
      }
      headerExtra={
        <>
          {hasData && showControls && showAxisControls ? (
            <>
              <SegmentedControl<OpticalAxisUnit>
                ariaLabel={plotCtx.messages.optical.horizontalAxis}
                value={activeUnit}
                onChange={commitUnit}
                options={[
                  { value: 'ev', label: 'eV' },
                  { value: 'nm', label: 'nm' },
                ]}
              />
              <RangeNumberInput
                label={
                  activeUnit === 'nm'
                    ? plotCtx.messages.optical.wavelengthRange
                    : plotCtx.messages.optical.energyRange
                }
                value={displayedRange}
                onCommit={commitRange}
                min={activeUnit === 'nm' ? 0 : undefined}
                step={activeUnit === 'nm' ? 50 : 0.5}
                minPlaceholder={plotCtx.messages.common.min}
                maxPlaceholder={plotCtx.messages.common.max}
              />
              {prepared && hasWiderFullRange ? (
                <ToolbarButton
                  onClick={() => commitRange(isFullRange ? null : prepared.fullXRange)}
                >
                  {isFullRange
                    ? plotCtx.messages.common.defaultRange
                    : plotCtx.messages.common.fullRange}
                </ToolbarButton>
              ) : null}
            </>
          ) : null}
          {headerExtra}
        </>
      }
      footer={hasData && !bare ? <span>{plotCtx.messages.common.zoomHint}</span> : undefined}
    >
      {hasData ? (
        <PlotlyHost
          ref={state.setMergedRef}
          data={built.traces}
          layout={built.layout}
          modules={built.modules}
          plotly={plotCtx.plotly}
          revision={state.resetRevision}
          onRelayout={state.handleRelayout}
          onDoubleClick={state.handleReset}
          onHover={sync || onHoverXChange ? state.handleHover : undefined}
          onUnhover={sync || onHoverXChange ? state.handleUnhover : undefined}
        />
      ) : (
        <ChartEmptyState />
      )}
    </ChartShell>
  );
}

export function AbsorptionSpectrumChart(props: OpticalSingleChartProps) {
  return <OpticalSingleChartView props={props} variant="absorption" />;
}

export function OpticalAnisotropyChart(props: OpticalSingleChartProps) {
  return <OpticalSingleChartView props={props} variant="anisotropy" />;
}

export interface OpticalSpectrumGroupProps extends MatsciPlotLocalOverrides {
  data: OpticalSpectrumData | null | undefined;
  height?: number | string;
  bare?: boolean;
  showControls?: boolean;
  /** Show individual Export/Fullscreen buttons on each optical sub-panel. Defaults to false for flat alignment. */
  showPanelControls?: boolean;
  defaultXUnit?: OpticalAxisUnit;
  xUnit?: OpticalAxisUnit;
  onXUnitChange?: (unit: OpticalAxisUnit) => void;
  className?: string;
  style?: CSSProperties;
}

function OpticalGroupToolbar({
  data,
  locale,
  theme,
  texts,
}: {
  data: OpticalSpectrumData;
  locale?: OpticalSpectrumGroupProps['locale'];
  theme?: OpticalSpectrumGroupProps['theme'];
  texts?: OpticalSpectrumGroupProps['texts'];
}) {
  const plotCtx = useMatsciPlot({ locale, theme, texts });
  const sync = useOpticalStableSync();
  const unit = sync?.xUnit ?? 'ev';
  const prepared = useMemo(() => prepareOpticalPoints(data, unit), [data, unit]);
  if (!sync || !prepared) return null;

  const displayedRange = sync.xRange ?? prepared.defaultXRange;
  const hasWiderFullRange =
    Math.abs(prepared.defaultXRange[0] - prepared.fullXRange[0]) > 1e-3 ||
    Math.abs(prepared.defaultXRange[1] - prepared.fullXRange[1]) > 1e-3;
  const isFullRange =
    Math.abs(displayedRange[0] - prepared.fullXRange[0]) < 1e-3 &&
    Math.abs(displayedRange[1] - prepared.fullXRange[1]) < 1e-3;

  return (
    <div
      className="mpk-root"
      data-slot="optical-group-toolbar"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
      }}
    >
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <SegmentedControl<OpticalAxisUnit>
          ariaLabel={plotCtx.messages.optical.horizontalAxis}
          value={unit}
          onChange={sync.setXUnit}
          options={[
            { value: 'ev', label: 'eV' },
            { value: 'nm', label: 'nm' },
          ]}
        />
        <RangeNumberInput
          label={
            unit === 'nm'
              ? plotCtx.messages.optical.wavelengthRange
              : plotCtx.messages.optical.energyRange
          }
          value={displayedRange}
          onCommit={sync.setXRange}
          min={unit === 'nm' ? 0 : undefined}
          step={unit === 'nm' ? 50 : 0.5}
          minPlaceholder={plotCtx.messages.common.min}
          maxPlaceholder={plotCtx.messages.common.max}
        />
        {hasWiderFullRange ? (
          <ToolbarButton onClick={() => sync.setXRange(isFullRange ? null : prepared.fullXRange)}>
            {isFullRange ? plotCtx.messages.common.defaultRange : plotCtx.messages.common.fullRange}
          </ToolbarButton>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Linked 2-panel Linear Optical composite synchronizing `eV <-> nm` units, X-axis box zoom
 * (with automatic visible Y-axis rescaling on both plots), and vertical hover crosshair.
 */
export function OpticalSpectrumGroup({
  data,
  height = 350,
  bare = false,
  showControls = true,
  showPanelControls = false,
  defaultXUnit = 'ev',
  xUnit,
  onXUnitChange,
  locale,
  theme,
  texts,
  plotly,
  className,
  style,
}: OpticalSpectrumGroupProps) {
  const plotCtx = useMatsciPlot({ locale, theme, texts, plotly });
  useEffect(() => {
    if (data) {
      warnInvalidSchema('OpticalSpectrumGroup', () => validateOpticalSpectrumData(data));
    }
  }, [data]);

  if (!data || data.points.length === 0) {
    return <ChartEmptyState className={className} />;
  }

  const hasAnisotropy = data.points.some(
    (pt) =>
      (typeof pt.anisotropyRatio === 'number' && Number.isFinite(pt.anisotropyRatio)) ||
      (pt.anisotropyRatio === undefined &&
        pt.absorbX !== null &&
        pt.absorbY !== null &&
        Math.abs(pt.absorbY) > 1e-12),
  );

  const shared = {
    data,
    height,
    bare,
    showControls: showPanelControls,
    showAxisControls: false,
    locale,
    theme,
    texts,
    plotly,
  };

  return (
    <OpticalSyncProvider defaultXUnit={defaultXUnit} xUnit={xUnit} onXUnitChange={onXUnitChange}>
      <div
        className={className}
        data-slot="optical-spectrum-group"
        style={{ display: 'grid', gap: 12, width: '100%', ...style }}
      >
        {showControls ? (
          <OpticalGroupToolbar data={data} locale={locale} theme={theme} texts={texts} />
        ) : null}
        <div
          style={{
            display: 'grid',
            gap: 20,
            gridTemplateColumns: hasAnisotropy
              ? 'repeat(auto-fit, minmax(360px, 1fr))'
              : 'minmax(0, 1fr)',
            alignItems: 'start',
          }}
        >
          <AbsorptionSpectrumChart
            {...shared}
            title={bare ? undefined : plotCtx.messages.optical.absorptionTitle}
          />
          {hasAnisotropy ? (
            <OpticalAnisotropyChart
              {...shared}
              title={bare ? undefined : plotCtx.messages.optical.anisotropyTitle}
            />
          ) : null}
        </div>
      </div>
    </OpticalSyncProvider>
  );
}
