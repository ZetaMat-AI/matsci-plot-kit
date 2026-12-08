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
import { assignRef, triggerDataUrlDownload } from '../../../core/domUtils';
import {
  ThreeHost,
  type ThreeHostHandle,
  type ThreeSceneEngine,
  type ThreeSceneEngineOptions,
} from '../../../core/three';
import {
  ChartEmptyState,
  ChartShell,
  RangeNumberInput,
  type MatsciPlotIcons,
} from '../../../primitives';
import { useMatsciPlot } from '../../../provider/MatsciPlotProvider';
import type { MatsciPlotLocalOverrides } from '../../../provider/types';
import {
  validateMulticomponentPhaseDiagramData,
  type MulticomponentPhasePoint,
  type QuaternaryPhaseDiagramData,
  type TernaryPhaseDiagramData,
} from '../../../schemas/phaseDiagram';
import { warnInvalidSchema } from '../../../schemas/validation';
import type { NumericRange } from '../../../sync/EnergyRangeSyncProvider';
import type { PhaseStatusVisibility } from '../../../sync/PhaseDiagramSyncProvider';
import {
  getPhaseStatusColor,
  getPhaseStatusLabel,
  MetastableThresholdEditor,
  PhaseStatusLegend,
  usePhaseDiagramControlsState,
} from '../shared/phaseDiagramControls';
import { computeTernaryEnergyRange } from './geometry';
import {
  PhaseDiagram3DScene,
  type Multicomponent3DData,
  type Phase3DHoverPayload,
} from './PhaseDiagram3DScene';

// @agent-extract-start:phase-3d-props
export interface PhaseDiagram3DCommonProps extends MatsciPlotLocalOverrides {
  title?: ReactNode;
  subtitle?: ReactNode;
  height?: number | string;
  bare?: boolean;
  showControls?: boolean;
  showStatusLegend?: boolean;
  showThresholdControl?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onHoverChange?: (id: string | null) => void;
  visibleStatuses?: PhaseStatusVisibility;
  onVisibleStatusesChange?: (next: PhaseStatusVisibility) => void;
  metastableThresholdMev?: number;
  onMetastableThresholdMevChange?: (mev: number) => void;
  toolbarSlot?: ReactNode;
  headerExtra?: ReactNode;
  icons?: Partial<MatsciPlotIcons>;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<ThreeHostHandle>;
}

export interface TernaryPhaseDiagram3DProps extends PhaseDiagram3DCommonProps {
  data: TernaryPhaseDiagramData | null | undefined;
  showEnergyRangeControl?: boolean;
  energyRange?: NumericRange | null;
  onEnergyRangeChange?: (range: NumericRange | null) => void;
}

export interface QuaternaryPhaseDiagram3DProps extends PhaseDiagram3DCommonProps {
  data: QuaternaryPhaseDiagramData | null | undefined;
}
// @agent-extract-end:phase-3d-props

interface Internal3DViewProps extends PhaseDiagram3DCommonProps {
  data: Multicomponent3DData | null | undefined;
  showEnergyRangeControl?: boolean;
  energyRange?: NumericRange | null;
  onEnergyRangeChange?: (range: NumericRange | null) => void;
}

function PhaseDiagram3DView({
  data,
  title,
  subtitle,
  height = 480,
  bare = false,
  showControls = true,
  showStatusLegend = true,
  showThresholdControl = false,
  showEnergyRangeControl = false,
  selectedId: controlledSelectedId,
  onSelect,
  onHoverChange,
  visibleStatuses: controlledStatuses,
  onVisibleStatusesChange,
  metastableThresholdMev: controlledThreshold,
  onMetastableThresholdMevChange,
  energyRange: controlledEnergyRange,
  onEnergyRangeChange,
  toolbarSlot,
  headerExtra,
  icons,
  locale,
  theme,
  texts,
  className,
  style,
  ref,
}: Internal3DViewProps) {
  const plotCtx = useMatsciPlot({ locale, theme, texts });
  const {
    sync,
    selectedId,
    visibleStatuses,
    thresholdMev,
    energyRange,
    commitSelect,
    toggleStatus,
    commitThreshold,
    commitEnergyRange,
  } = usePhaseDiagramControlsState({
    dataThresholdMev: data?.metastableThresholdMev,
    selectedId: controlledSelectedId,
    onSelect,
    visibleStatuses: controlledStatuses,
    onVisibleStatusesChange,
    metastableThresholdMev: controlledThreshold,
    onMetastableThresholdMevChange,
    energyRange: controlledEnergyRange,
    onEnergyRangeChange,
  });

  const hostRef = useRef<ThreeHostHandle | null>(null);
  const sceneControllerRef = useRef<PhaseDiagram3DScene | null>(null);
  const tooltipElRef = useRef<HTMLDivElement | null>(null);
  const lastHoveredIdRef = useRef<string | null>(null);

  const [hoveredRecord, setHoveredRecord] = useState<MulticomponentPhasePoint | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    if (data) {
      warnInvalidSchema(
        data.dimension === 3 ? 'TernaryPhaseDiagram3D' : 'QuaternaryPhaseDiagram3D',
        () => validateMulticomponentPhaseDiagramData(data),
      );
    }
  }, [data]);

  const defaultEnergyRange = useMemo<NumericRange>(() => {
    if (data?.dimension === 3) {
      return computeTernaryEnergyRange(data.points);
    }
    return [-1.5, 0];
  }, [data]);

  const handleHoverPayload = useCallback(
    (payload: Phase3DHoverPayload | null) => {
      if (!payload) {
        if (lastHoveredIdRef.current !== null) {
          lastHoveredIdRef.current = null;
          setHoveredRecord(null);
          sync?.setHoveredId(null);
          onHoverChange?.(null);
        }
        return;
      }
      // Position tooltip directly via DOM style to avoid 60fps React re-renders while moving over the same point.
      if (tooltipElRef.current) {
        tooltipElRef.current.style.transform = `translate3d(${Math.round(payload.clientX + 14)}px, ${Math.round(payload.clientY - 12)}px, 0)`;
      }
      const nextId = payload.point.materialId ?? payload.point.id;
      if (lastHoveredIdRef.current !== nextId) {
        lastHoveredIdRef.current = nextId;
        setHoveredRecord(payload.point);
        sync?.setHoveredId(nextId);
        onHoverChange?.(nextId);
      }
    },
    [onHoverChange, sync],
  );

  const latestPropsRef = useRef({
    data,
    theme: plotCtx.theme,
    visibleStatuses,
    selectedId,
    energyRange,
    commitSelect,
    handleHoverPayload,
  });
  useEffect(() => {
    latestPropsRef.current = {
      data,
      theme: plotCtx.theme,
      visibleStatuses,
      selectedId,
      energyRange,
      commitSelect,
      handleHoverPayload,
    };
    sceneControllerRef.current?.setCallbacks({
      onSelect: commitSelect,
      onHover: handleHoverPayload,
    });
  });

  const isTernary = data?.dimension === 3;
  const engineOptions = useMemo<Omit<ThreeSceneEngineOptions, 'background'>>(
    () => ({
      fov: 34,
      cameraPosition: isTernary ? [4.85, 3.35, 5.75] : [5.2, 3.55, 5.85],
      cameraTarget: [0, isTernary ? 0.12 : 0, 0],
      minDistance: isTernary ? 1.8 : 2.2,
      maxDistance: 12,
      enablePan: false,
      onBeforeRender: (ctx) => sceneControllerRef.current?.handleBeforeRender(ctx) ?? false,
      onAfterRender: (ctx) => sceneControllerRef.current?.handleAfterRender(ctx),
    }),
    [isTernary],
  );

  const handleSceneReady = useCallback((engine: ThreeSceneEngine) => {
    const snap = latestPropsRef.current;
    const controller = new PhaseDiagram3DScene(engine, snap.theme, {
      onSelect: snap.commitSelect,
      onHover: snap.handleHoverPayload,
    });
    sceneControllerRef.current = controller;
    controller.setVisibleStatuses(snap.visibleStatuses);
    controller.setData(snap.data ?? null, snap.energyRange);
    controller.setSelectedId(snap.selectedId);
    return () => {
      controller.dispose();
      sceneControllerRef.current = null;
    };
  }, []);

  // In-place reactive updates (NEVER destroys WebGL context; no-ops when unchanged!)
  useEffect(() => {
    sceneControllerRef.current?.setData(data ?? null, energyRange);
  }, [data, energyRange]);

  useEffect(() => {
    sceneControllerRef.current?.setVisibleStatuses(visibleStatuses);
  }, [visibleStatuses]);

  useEffect(() => {
    sceneControllerRef.current?.setSelectedId(selectedId);
  }, [selectedId]);

  useEffect(() => {
    sceneControllerRef.current?.setTheme(plotCtx.theme);
  }, [plotCtx.theme]);

  const handleExportPng = useCallback(() => {
    const controller = sceneControllerRef.current;
    if (!controller) return;
    const legendItems = (['stable', 'metastable', 'other'] as const).map((status) => ({
      label: getPhaseStatusLabel(status, thresholdMev, plotCtx.messages),
      color: getPhaseStatusColor(status, plotCtx.theme),
      filled: status === 'stable',
    }));
    const dataUrl = controller.exportPngDataUrl(legendItems);
    triggerDataUrlDownload(
      dataUrl,
      isTernary ? 'ternary-phase-diagram-3d.png' : 'quaternary-phase-diagram-3d.png',
    );
  }, [isTernary, thresholdMev, plotCtx.messages, plotCtx.theme]);

  const setMergedRef = useCallback(
    (handle: ThreeHostHandle | null) => {
      hostRef.current = handle;
      assignRef(ref, handle);
    },
    [ref],
  );

  const hasData = Boolean(data && data.points.length > 0);
  const energyUnit = data?.energyUnit ?? plotCtx.messages.phaseDiagram.energyUnit;
  const baseTitle = isTernary
    ? plotCtx.messages.phaseDiagram.ternary3dTitle
    : plotCtx.messages.phaseDiagram.quaternary3dTitle;
  const systemTitle = data ? `${data.elements.join('–')} ${baseTitle}` : baseTitle;

  return (
    <ChartShell
      title={title ?? (bare ? undefined : systemTitle)}
      subtitle={subtitle}
      bare={bare}
      height={height}
      showControls={showControls}
      toolbarSlot={toolbarSlot}
      icons={icons}
      locale={locale}
      theme={theme}
      texts={texts}
      className={className}
      style={style}
      onResetView={
        hasData
          ? () => {
              if (isTernary) commitEnergyRange(null);
              hostRef.current?.resetCamera();
            }
          : undefined
      }
      onExportPng={hasData ? handleExportPng : undefined}
      headerExtra={
        <>
          {hasData && showControls && showStatusLegend ? (
            <PhaseStatusLegend
              visibleStatuses={visibleStatuses}
              thresholdMev={thresholdMev}
              onToggleStatus={toggleStatus}
              theme={plotCtx.theme}
              messages={plotCtx.messages}
            />
          ) : null}
          {hasData && showControls && showThresholdControl ? (
            <MetastableThresholdEditor
              valueMev={thresholdMev}
              onChangeMev={commitThreshold}
              messages={plotCtx.messages}
            />
          ) : null}
          {hasData && isTernary && showControls && showEnergyRangeControl ? (
            <RangeNumberInput
              label={plotCtx.messages.phaseDiagram.formationEnergyLabel}
              value={energyRange ?? defaultEnergyRange}
              onCommit={commitEnergyRange}
              step={0.1}
              minPlaceholder={plotCtx.messages.common.min}
              maxPlaceholder={plotCtx.messages.common.max}
            />
          ) : null}
          {headerExtra}
        </>
      }
      footer={hasData && !bare ? <span>{plotCtx.messages.common.orbitHint}</span> : undefined}
    >
      {!hasData ? (
        <ChartEmptyState />
      ) : webglError ? (
        <ChartEmptyState title={plotCtx.messages.common.renderError} description={webglError} />
      ) : (
        <>
          <ThreeHost
            ref={setMergedRef}
            theme={theme}
            engineOptions={engineOptions}
            onSceneReady={handleSceneReady}
            onError={(err) => setWebglError(err.message)}
          />
          <div
            ref={tooltipElRef}
            className="mpk-tooltip-popup"
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              display: hoveredRecord ? 'block' : 'none',
              willChange: 'transform',
            }}
          >
            {hoveredRecord ? (
              <div>
                <strong>{hoveredRecord.formula}</strong>
                {hoveredRecord.materialId ? <div>{hoveredRecord.materialId}</div> : null}
                <div>
                  {`${plotCtx.messages.phaseDiagram.formationEnergyLabel}: ${hoveredRecord.formationEnergy.toFixed(3)} ${energyUnit}`}
                </div>
                <div>
                  {`${plotCtx.messages.phaseDiagram.energyAboveHullLabel}: ${hoveredRecord.energyAboveHull.toFixed(3)} ${energyUnit}`}
                </div>
              </div>
            ) : null}
          </div>
        </>
      )}
    </ChartShell>
  );
}

export function TernaryPhaseDiagram3D(props: TernaryPhaseDiagram3DProps) {
  return (
    <PhaseDiagram3DView {...props} showEnergyRangeControl={props.showEnergyRangeControl ?? true} />
  );
}

export function QuaternaryPhaseDiagram3D(props: QuaternaryPhaseDiagram3DProps) {
  return <PhaseDiagram3DView {...props} showEnergyRangeControl={false} />;
}
