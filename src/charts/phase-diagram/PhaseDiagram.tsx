import { lazy, Suspense, useCallback, useState, type CSSProperties, type ReactNode } from 'react';
import {
  ChartEmptyState,
  ChartShell,
  SegmentedControl,
  type MatsciPlotIcons,
} from '../../primitives';
import { useMatsciPlot } from '../../provider/MatsciPlotProvider';
import type { MatsciPlotLocalOverrides } from '../../provider/types';
import type { PhaseDiagramData } from '../../schemas/phaseDiagram';
import type { NumericRange } from '../../sync/EnergyRangeSyncProvider';
import {
  usePhaseDiagramStableSync,
  type PhaseStatusVisibility,
  type TernaryViewMode,
} from '../../sync/PhaseDiagramSyncProvider';

const LazyBinaryPhaseDiagram = lazy(() =>
  import('./2d/BinaryPhaseDiagram').then((m) => ({ default: m.BinaryPhaseDiagram })),
);
const LazyTernaryPhaseDiagram2D = lazy(() =>
  import('./2d/TernaryPhaseDiagram2D').then((m) => ({ default: m.TernaryPhaseDiagram2D })),
);
const LazyTernaryPhaseDiagram3D = lazy(() =>
  import('./3d/PhaseDiagram3DView').then((m) => ({ default: m.TernaryPhaseDiagram3D })),
);
const LazyQuaternaryPhaseDiagram3D = lazy(() =>
  import('./3d/PhaseDiagram3DView').then((m) => ({ default: m.QuaternaryPhaseDiagram3D })),
);

// @agent-extract-start:unified-phase-props
export interface PhaseDiagramProps extends MatsciPlotLocalOverrides {
  data: PhaseDiagramData | null | undefined;
  title?: ReactNode;
  subtitle?: ReactNode;
  height?: number | string;
  bare?: boolean;
  showControls?: boolean;
  showStatusLegend?: boolean;
  showEnergyRangeControl?: boolean;
  showThresholdControl?: boolean;
  showFacetFill?: boolean;
  /** Controlled 2D / 3D mode for ternary systems (dimension === 3). */
  ternaryViewMode?: TernaryViewMode;
  defaultTernaryViewMode?: TernaryViewMode;
  onTernaryViewModeChange?: (mode: TernaryViewMode) => void;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onHoverChange?: (id: string | null) => void;
  visibleStatuses?: PhaseStatusVisibility;
  onVisibleStatusesChange?: (next: PhaseStatusVisibility) => void;
  metastableThresholdMev?: number;
  onMetastableThresholdMevChange?: (mev: number) => void;
  energyRange?: NumericRange | null;
  onEnergyRangeChange?: (range: NumericRange | null) => void;
  webglThreshold?: number;
  toolbarSlot?: ReactNode;
  headerExtra?: ReactNode;
  icons?: Partial<MatsciPlotIcons>;
  className?: string;
  style?: CSSProperties;
}
// @agent-extract-end:unified-phase-props

/**
 * Unified auto-dispatching Phase Diagram component supporting Binary (2D),
 * Ternary (switchable 3D Prism <-> 2D Planar), and Quaternary (3D Tetrahedron),
 * with lazy-loaded engine chunks.
 */
export function PhaseDiagram({
  data,
  ternaryViewMode: controlledTernaryMode,
  defaultTernaryViewMode = '3d',
  onTernaryViewModeChange,
  headerExtra,
  ...rest
}: PhaseDiagramProps) {
  const plotCtx = useMatsciPlot({ locale: rest.locale, theme: rest.theme, texts: rest.texts });
  const sync = usePhaseDiagramStableSync();
  const [localTernaryMode, setLocalTernaryMode] = useState<TernaryViewMode>(defaultTernaryViewMode);

  const activeTernaryMode = controlledTernaryMode ?? sync?.ternaryViewMode ?? localTernaryMode;

  const commitTernaryMode = useCallback(
    (mode: TernaryViewMode) => {
      if (controlledTernaryMode === undefined) {
        if (sync) sync.setTernaryViewMode(mode);
        else setLocalTernaryMode(mode);
      }
      onTernaryViewModeChange?.(mode);
    },
    [controlledTernaryMode, onTernaryViewModeChange, sync],
  );

  if (!data || data.points.length === 0) {
    return (
      <ChartShell
        title={rest.title}
        subtitle={rest.subtitle}
        bare={rest.bare}
        height={rest.height ?? 420}
        showControls={false}
        headerExtra={headerExtra}
        locale={rest.locale}
        theme={rest.theme}
        texts={rest.texts}
        className={rest.className}
        style={rest.style}
      >
        <ChartEmptyState />
      </ChartShell>
    );
  }

  const fallback = (
    <div
      className="mpk-root"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: typeof rest.height === 'number' ? rest.height : 360,
        color: plotCtx.theme.inkMuted,
      }}
    >
      {plotCtx.messages.common.loading}
    </div>
  );

  if (data.dimension === 2) {
    return (
      <Suspense fallback={fallback}>
        <LazyBinaryPhaseDiagram {...rest} data={data} headerExtra={headerExtra} />
      </Suspense>
    );
  }

  if (data.dimension === 3) {
    const viewToggle =
      rest.showControls !== false ? (
        <SegmentedControl<TernaryViewMode>
          ariaLabel={plotCtx.messages.phaseDiagram.viewMode}
          value={activeTernaryMode}
          onChange={commitTernaryMode}
          options={[
            { value: '3d', label: plotCtx.messages.phaseDiagram.threeDimensionalView },
            { value: '2d', label: plotCtx.messages.phaseDiagram.flatView },
          ]}
        />
      ) : null;

    const mergedExtra = (
      <>
        {viewToggle}
        {headerExtra}
      </>
    );

    return (
      <Suspense fallback={fallback}>
        {activeTernaryMode === '2d' ? (
          <LazyTernaryPhaseDiagram2D {...rest} data={data} headerExtra={mergedExtra} />
        ) : (
          <LazyTernaryPhaseDiagram3D {...rest} data={data} headerExtra={mergedExtra} />
        )}
      </Suspense>
    );
  }

  return (
    <Suspense fallback={fallback}>
      <LazyQuaternaryPhaseDiagram3D {...rest} data={data} headerExtra={headerExtra} />
    </Suspense>
  );
}
