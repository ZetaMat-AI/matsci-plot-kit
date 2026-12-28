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
import { deriveMechanicalPolarFromStiffness2D } from '../../adapters/math';
import { assignRef } from '../../core/domUtils';
import { PlotlyHost, type PlotlyHostHandle } from '../../core/plotly';
import { extractHoverPolarAngle } from '../../core/plotly/plotlyEvents';
import { ChartEmptyState, ChartShell, type MatsciPlotIcons } from '../../primitives';
import { useMatsciPlot } from '../../provider/MatsciPlotProvider';
import type { MatsciPlotLocalOverrides } from '../../provider/types';
import {
  validateMechanicalPolarData,
  validateMechanicalPolarSeries,
  type MechanicalPolarData,
  type MechanicalPolarSeries,
} from '../../schemas/mechanical';
import { warnInvalidSchema } from '../../schemas/validation';
import {
  MechanicalAngleSyncProvider,
  useMechanicalAngleSync,
} from '../../sync/MechanicalAngleSyncProvider';
import {
  buildMechanicalAngleCursorTrace,
  buildMechanicalPolarPlot,
} from './mechanicalPolarBuilder';

// @agent-extract-start:mechanical-chart-props
export interface MechanicalPolarChartProps extends MatsciPlotLocalOverrides {
  data: MechanicalPolarSeries | null | undefined;
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Physical symbol shown in hover/readout (e.g. "E(θ)", "ν(θ)", "G(θ)"). */
  symbol?: string;
  /** Primary curve color override. */
  color?: string;
  /** Unit override (defaults to `data.unit`). */
  unit?: string;
  height?: number | string;
  bare?: boolean;
  showControls?: boolean;
  /** Controlled active polar angle θ in degrees. Automatically syncs with MechanicalAngleSyncProvider. */
  activeAngle?: number | null;
  onActiveAngleChange?: (angle: number | null) => void;
  toolbarSlot?: ReactNode;
  headerExtra?: ReactNode;
  icons?: Partial<MatsciPlotIcons>;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<PlotlyHostHandle>;
}
// @agent-extract-end:mechanical-chart-props

function formatScalar(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const normalized = Math.abs(value) < 1e-12 ? 0 : value;
  const abs = Math.abs(normalized);
  if (abs >= 100) return normalized.toFixed(1);
  if (abs >= 1) return normalized.toFixed(2);
  return normalized.toFixed(3);
}

function normalizeDisplayUnit(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed || trimmed === '无量纲' || trimmed.toLowerCase() === 'dimensionless') return '';
  return trimmed;
}

export function MechanicalPolarChart({
  data,
  title,
  subtitle,
  symbol = 'f(θ)',
  color,
  unit,
  height = 340,
  bare = false,
  showControls = true,
  activeAngle: controlledAngle,
  onActiveAngleChange,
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
}: MechanicalPolarChartProps) {
  const plotCtx = useMatsciPlot({ locale, theme, texts, plotly });
  const sync = useMechanicalAngleSync();
  const hostRef = useRef<PlotlyHostHandle | null>(null);
  const [localPinnedAngle, setLocalPinnedAngle] = useState<number | null>(null);
  const [localHoverAngle, setLocalHoverAngle] = useState<number | null>(null);
  const [resetRevision, setResetRevision] = useState(0);

  useEffect(() => {
    if (data) {
      warnInvalidSchema('MechanicalPolarChart', () => validateMechanicalPolarSeries(data));
    }
  }, [data]);

  const prevDataRef = useRef(data);
  useEffect(() => {
    if (prevDataRef.current !== data) {
      prevDataRef.current = data;
      setLocalPinnedAngle(null);
      setLocalHoverAngle(null);
    }
  }, [data]);

  const effectiveAngle =
    controlledAngle !== undefined
      ? controlledAngle
      : sync
        ? (sync.activeAngle ?? sync.pinnedAngle ?? null)
        : (localHoverAngle ?? localPinnedAngle);

  const curveColor = color ?? plotCtx.theme.primary;
  // Memoize expensive normalization & signed-curve zero-crossing split independently of hovered angle
  const baseBuilt = useMemo(
    () =>
      buildMechanicalPolarPlot({
        series: data,
        symbol,
        color: curveColor,
        unit,
        theme: plotCtx.theme,
        messages: plotCtx.messages,
        activeAngle: null,
      }),
    [data, symbol, curveColor, unit, plotCtx.theme, plotCtx.messages],
  );

  const cursorOverlay = useMemo(() => {
    if (!baseBuilt.normalized || typeof effectiveAngle !== 'number') return null;
    return buildMechanicalAngleCursorTrace(
      baseBuilt.normalized,
      effectiveAngle,
      curveColor,
      plotCtx.theme,
    );
  }, [baseBuilt.normalized, effectiveAngle, curveColor, plotCtx.theme]);

  const traces = useMemo(
    () => (cursorOverlay ? [...baseBuilt.traces, cursorOverlay.trace] : baseBuilt.traces),
    [baseBuilt.traces, cursorOverlay],
  );
  const activeValue = cursorOverlay?.value ?? null;

  const handleHover = useCallback(
    (event: Record<string, unknown>) => {
      const angle = extractHoverPolarAngle(event);
      if (angle === null) return;
      if (controlledAngle === undefined) {
        if (sync) sync.setActiveAngle(angle);
        else setLocalHoverAngle(angle);
      }
      onActiveAngleChange?.(angle);
    },
    [controlledAngle, onActiveAngleChange, sync],
  );

  const handleUnhover = useCallback(() => {
    if (controlledAngle === undefined) {
      if (sync) sync.setActiveAngle(null);
      else setLocalHoverAngle(null);
    }
    onActiveAngleChange?.(null);
  }, [controlledAngle, onActiveAngleChange, sync]);

  const handleClick = useCallback(
    (event: Record<string, unknown>) => {
      const angle = extractHoverPolarAngle(event);
      if (angle === null) return;
      if (sync) {
        const next =
          sync.pinnedAngle !== null && Math.abs(sync.pinnedAngle - angle) < 1 ? null : angle;
        sync.setPinnedAngle(next);
      } else if (controlledAngle === undefined) {
        setLocalPinnedAngle((prev) => (prev !== null && Math.abs(prev - angle) < 1 ? null : angle));
      }
    },
    [controlledAngle, sync],
  );

  const setMergedRef = useCallback(
    (handle: PlotlyHostHandle | null) => {
      hostRef.current = handle;
      assignRef(ref, handle);
    },
    [ref],
  );

  const stats = baseBuilt.normalized?.stats ?? null;
  const resolvedUnit = normalizeDisplayUnit(unit ?? data?.unit);
  const unitSuffix = resolvedUnit ? ` ${resolvedUnit}` : '';
  const displayAngleDeg =
    effectiveAngle !== null && Number.isFinite(effectiveAngle)
      ? Math.round(((effectiveAngle % 360) + 360) % 360) % 360
      : null;

  const footerNode = stats ? (
    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: 8 }}>
      <span>
        {stats.isIsotropic
          ? `${plotCtx.messages.mechanical.isotropic}: ${formatScalar(stats.max)}${unitSuffix}`
          : `${plotCtx.messages.mechanical.minValue}: ${formatScalar(stats.min)}${unitSuffix} · ${plotCtx.messages.mechanical.maxValue}: ${formatScalar(stats.max)}${unitSuffix}`}
      </span>
      {displayAngleDeg !== null && activeValue !== null ? (
        <span style={{ fontFamily: plotCtx.theme.monoFontFamily }}>
          {`${plotCtx.messages.mechanical.angleLabel} = ${displayAngleDeg}° · ${symbol} = ${formatScalar(activeValue)}${unitSuffix}`}
        </span>
      ) : null}
    </div>
  ) : undefined;

  return (
    <ChartShell
      title={title}
      subtitle={subtitle}
      bare={bare}
      height={height}
      showControls={showControls}
      toolbarSlot={toolbarSlot}
      headerExtra={headerExtra}
      icons={icons}
      locale={locale}
      theme={theme}
      texts={texts}
      plotly={plotly}
      className={className}
      style={style}
      onResetView={
        stats
          ? () => {
              sync?.setPinnedAngle(null);
              sync?.setActiveAngle(null);
              setLocalPinnedAngle(null);
              setLocalHoverAngle(null);
              setResetRevision((r) => r + 1);
            }
          : undefined
      }
      onExportPng={
        stats
          ? () => void hostRef.current?.exportPng({ filename: 'mechanical-polar.png' })
          : undefined
      }
      onExportSvg={
        stats
          ? () => void hostRef.current?.exportSvg({ filename: 'mechanical-polar.svg' })
          : undefined
      }
      footer={footerNode}
    >
      {stats ? (
        <PlotlyHost
          ref={setMergedRef}
          data={traces}
          layout={baseBuilt.layout}
          modules={baseBuilt.modules}
          plotly={plotCtx.plotly}
          revision={resetRevision}
          onHover={handleHover}
          onUnhover={handleUnhover}
          onClick={handleClick}
        />
      ) : (
        <ChartEmptyState />
      )}
    </ChartShell>
  );
}

export function YoungsModulusChart(props: MechanicalPolarChartProps) {
  const plotCtx = useMatsciPlot({ locale: props.locale, theme: props.theme, texts: props.texts });
  return (
    <MechanicalPolarChart
      {...props}
      title={props.title ?? (props.bare ? undefined : plotCtx.messages.mechanical.youngsModulus)}
      symbol={props.symbol ?? 'E(θ)'}
      color={props.color ?? plotCtx.theme.seriesPalette[1] ?? '#dc2626'}
      unit={props.unit ?? props.data?.unit ?? 'N/m'}
    />
  );
}

export function PoissonsRatioChart(props: MechanicalPolarChartProps) {
  const plotCtx = useMatsciPlot({ locale: props.locale, theme: props.theme, texts: props.texts });
  return (
    <MechanicalPolarChart
      {...props}
      title={props.title ?? (props.bare ? undefined : plotCtx.messages.mechanical.poissonsRatio)}
      symbol={props.symbol ?? 'ν(θ)'}
      color={props.color ?? plotCtx.theme.seriesPalette[0] ?? '#2563eb'}
      unit={props.unit ?? props.data?.unit ?? ''}
    />
  );
}

export function ShearModulusChart(props: MechanicalPolarChartProps) {
  const plotCtx = useMatsciPlot({ locale: props.locale, theme: props.theme, texts: props.texts });
  return (
    <MechanicalPolarChart
      {...props}
      title={props.title ?? (props.bare ? undefined : plotCtx.messages.mechanical.shearModulus)}
      symbol={props.symbol ?? 'G(θ)'}
      color={props.color ?? plotCtx.theme.seriesPalette[2] ?? '#0f766e'}
      unit={props.unit ?? props.data?.unit ?? 'N/m'}
    />
  );
}

export interface MechanicalPolarGroupProps extends MatsciPlotLocalOverrides {
  data: MechanicalPolarData | null | undefined;
  height?: number | string;
  bare?: boolean;
  /** Show individual Export/Fullscreen buttons on each polar sub-panel. Defaults to false for clean flat layout. */
  showControls?: boolean;
  /** Automatically synchronizes hovered/pinned polar angle θ across all 3 charts. Defaults to true. */
  syncAngles?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Responsive 3-panel mechanical anisotropy composite (Young's modulus, Poisson's ratio, Shear modulus)
 * with synchronized angle θ cursor and automatic fallback derivation from 2D stiffness tensor C_ij.
 */
export function MechanicalPolarGroup({
  data,
  height = 330,
  bare = false,
  showControls = false,
  syncAngles = true,
  locale,
  theme,
  texts,
  plotly,
  className,
  style,
}: MechanicalPolarGroupProps) {
  useEffect(() => {
    if (data) {
      warnInvalidSchema('MechanicalPolarGroup', () => validateMechanicalPolarData(data));
    }
  }, [data]);

  const resolvedData = useMemo<MechanicalPolarData | null>(() => {
    if (!data) return null;
    const derived = data.stiffnessTensor
      ? deriveMechanicalPolarFromStiffness2D(data.stiffnessTensor)
      : null;
    const youngsModulus = data.youngsModulus ?? derived?.youngsModulus ?? null;
    const poissonsRatio = data.poissonsRatio ?? derived?.poissonsRatio ?? null;
    const shearModulus = data.shearModulus ?? derived?.shearModulus ?? null;
    if (!youngsModulus && !poissonsRatio && !shearModulus) {
      return null;
    }
    return {
      youngsModulus,
      poissonsRatio,
      shearModulus,
      stiffnessTensor: data.stiffnessTensor,
    };
  }, [data]);

  const hasAny = Boolean(
    resolvedData?.youngsModulus || resolvedData?.poissonsRatio || resolvedData?.shearModulus,
  );

  if (!hasAny || !resolvedData) {
    return <ChartEmptyState className={className} />;
  }

  const sharedProps = { height, bare, showControls, locale, theme, texts, plotly };
  const grid = (
    <div
      className={className}
      data-slot="mechanical-polar-group"
      style={{
        display: 'grid',
        gap: 20,
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        alignItems: 'start',
        width: '100%',
        ...style,
      }}
    >
      {resolvedData.youngsModulus ? (
        <YoungsModulusChart {...sharedProps} data={resolvedData.youngsModulus} />
      ) : null}
      {resolvedData.poissonsRatio ? (
        <PoissonsRatioChart {...sharedProps} data={resolvedData.poissonsRatio} />
      ) : null}
      {resolvedData.shearModulus ? (
        <ShearModulusChart {...sharedProps} data={resolvedData.shearModulus} />
      ) : null}
    </div>
  );

  return syncAngles ? <MechanicalAngleSyncProvider>{grid}</MechanicalAngleSyncProvider> : grid;
}
