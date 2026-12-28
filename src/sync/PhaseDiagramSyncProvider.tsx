import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { areNumericRangesEqual, type NumericRange } from './rangeUtils';

// @agent-extract-start:phase-sync-types
export type PhaseStatusKey = 'stable' | 'metastable' | 'other';
export type TernaryViewMode = '3d' | '2d';
export type PhaseStatusVisibility = Record<PhaseStatusKey, boolean>;

export const DEFAULT_PHASE_STATUS_VISIBILITY: PhaseStatusVisibility = {
  stable: true,
  metastable: true,
  other: true,
};

export interface PhaseDiagramSyncContextValue {
  selectedId: string | null;
  hoveredId: string | null;
  visibleStatuses: PhaseStatusVisibility;
  metastableThresholdMev: number;
  energyRange: NumericRange | null;
  ternaryViewMode: TernaryViewMode;
  setSelectedId: (id: string | null) => void;
  setHoveredId: (id: string | null) => void;
  toggleStatus: (status: PhaseStatusKey) => void;
  setVisibleStatuses: (next: PhaseStatusVisibility) => void;
  setMetastableThresholdMev: (mev: number) => void;
  setEnergyRange: (range: NumericRange | null) => void;
  setTernaryViewMode: (mode: TernaryViewMode) => void;
}

export interface PhaseDiagramSyncProviderProps {
  selectedId?: string | null;
  onSelectedIdChange?: (id: string | null) => void;
  hoveredId?: string | null;
  onHoveredIdChange?: (id: string | null) => void;
  visibleStatuses?: PhaseStatusVisibility;
  onVisibleStatusesChange?: (next: PhaseStatusVisibility) => void;
  metastableThresholdMev?: number;
  defaultMetastableThresholdMev?: number;
  onMetastableThresholdMevChange?: (mev: number) => void;
  energyRange?: NumericRange | null;
  onEnergyRangeChange?: (range: NumericRange | null) => void;
  ternaryViewMode?: TernaryViewMode;
  defaultTernaryViewMode?: TernaryViewMode;
  onTernaryViewModeChange?: (mode: TernaryViewMode) => void;
  children: ReactNode;
}
// @agent-extract-end:phase-sync-types

export type PhaseDiagramStableSyncValue = Omit<PhaseDiagramSyncContextValue, 'hoveredId'>;

const PhaseDiagramStableContext = createContext<PhaseDiagramStableSyncValue | null>(null);
const PhaseDiagramHoverContext = createContext<string | null>(null);

export function PhaseDiagramSyncProvider({
  selectedId: controlledSelectedId,
  onSelectedIdChange,
  hoveredId: controlledHoveredId,
  onHoveredIdChange,
  visibleStatuses: controlledVisibleStatuses,
  onVisibleStatusesChange,
  metastableThresholdMev: controlledThreshold,
  defaultMetastableThresholdMev = 50,
  onMetastableThresholdMevChange,
  energyRange: controlledEnergyRange,
  onEnergyRangeChange,
  ternaryViewMode: controlledTernaryMode,
  defaultTernaryViewMode = '3d',
  onTernaryViewModeChange,
  children,
}: PhaseDiagramSyncProviderProps) {
  const [uncontrolledSelected, setUncontrolledSelected] = useState<string | null>(null);
  const [uncontrolledHovered, setUncontrolledHovered] = useState<string | null>(null);
  const [uncontrolledStatuses, setUncontrolledStatuses] = useState<PhaseStatusVisibility>(
    DEFAULT_PHASE_STATUS_VISIBILITY,
  );
  const [uncontrolledThreshold, setUncontrolledThreshold] = useState<number>(
    defaultMetastableThresholdMev,
  );
  const [uncontrolledEnergyRange, setUncontrolledEnergyRange] = useState<NumericRange | null>(null);
  const [uncontrolledTernaryMode, setUncontrolledTernaryMode] =
    useState<TernaryViewMode>(defaultTernaryViewMode);

  const selectedId =
    controlledSelectedId !== undefined ? controlledSelectedId : uncontrolledSelected;
  const hoveredId = controlledHoveredId !== undefined ? controlledHoveredId : uncontrolledHovered;
  const visibleStatuses =
    controlledVisibleStatuses !== undefined ? controlledVisibleStatuses : uncontrolledStatuses;
  const metastableThresholdMev =
    controlledThreshold !== undefined ? controlledThreshold : uncontrolledThreshold;
  const energyRange =
    controlledEnergyRange !== undefined ? controlledEnergyRange : uncontrolledEnergyRange;
  const ternaryViewMode =
    controlledTernaryMode !== undefined ? controlledTernaryMode : uncontrolledTernaryMode;

  const stateRef = useRef({
    selectedId,
    hoveredId,
    visibleStatuses,
    metastableThresholdMev,
    energyRange,
    ternaryViewMode,
  });
  useEffect(() => {
    stateRef.current = {
      selectedId,
      hoveredId,
      visibleStatuses,
      metastableThresholdMev,
      energyRange,
      ternaryViewMode,
    };
  });

  const setSelectedId = useCallback(
    (id: string | null) => {
      if (stateRef.current.selectedId === id) return;
      stateRef.current.selectedId = id;
      if (controlledSelectedId === undefined) setUncontrolledSelected(id);
      onSelectedIdChange?.(id);
    },
    [controlledSelectedId, onSelectedIdChange],
  );

  const setHoveredId = useCallback(
    (id: string | null) => {
      if (stateRef.current.hoveredId === id) return;
      stateRef.current.hoveredId = id;
      if (controlledHoveredId === undefined) setUncontrolledHovered(id);
      onHoveredIdChange?.(id);
    },
    [controlledHoveredId, onHoveredIdChange],
  );

  const setVisibleStatuses = useCallback(
    (next: PhaseStatusVisibility) => {
      const normalized =
        !next.stable && !next.metastable && !next.other ? DEFAULT_PHASE_STATUS_VISIBILITY : next;
      const cur = stateRef.current.visibleStatuses;
      if (
        cur.stable === normalized.stable &&
        cur.metastable === normalized.metastable &&
        cur.other === normalized.other
      ) {
        return;
      }
      stateRef.current.visibleStatuses = normalized;
      if (controlledVisibleStatuses === undefined) setUncontrolledStatuses(normalized);
      onVisibleStatusesChange?.(normalized);
    },
    [controlledVisibleStatuses, onVisibleStatusesChange],
  );

  const toggleStatus = useCallback(
    (status: PhaseStatusKey) => {
      const cur = stateRef.current.visibleStatuses;
      setVisibleStatuses({ ...cur, [status]: !cur[status] });
    },
    [setVisibleStatuses],
  );

  const setMetastableThresholdMev = useCallback(
    (mev: number) => {
      if (!Number.isFinite(mev) || stateRef.current.metastableThresholdMev === mev) return;
      stateRef.current.metastableThresholdMev = mev;
      if (controlledThreshold === undefined) setUncontrolledThreshold(mev);
      onMetastableThresholdMevChange?.(mev);
    },
    [controlledThreshold, onMetastableThresholdMevChange],
  );

  const setEnergyRange = useCallback(
    (range: NumericRange | null) => {
      if (areNumericRangesEqual(stateRef.current.energyRange, range)) return;
      stateRef.current.energyRange = range;
      if (controlledEnergyRange === undefined) setUncontrolledEnergyRange(range);
      onEnergyRangeChange?.(range);
    },
    [controlledEnergyRange, onEnergyRangeChange],
  );

  const setTernaryViewMode = useCallback(
    (mode: TernaryViewMode) => {
      if (stateRef.current.ternaryViewMode === mode) return;
      stateRef.current.ternaryViewMode = mode;
      if (controlledTernaryMode === undefined) setUncontrolledTernaryMode(mode);
      onTernaryViewModeChange?.(mode);
    },
    [controlledTernaryMode, onTernaryViewModeChange],
  );

  const stableValue = useMemo<PhaseDiagramStableSyncValue>(
    () => ({
      selectedId,
      visibleStatuses,
      metastableThresholdMev,
      energyRange,
      ternaryViewMode,
      setSelectedId,
      setHoveredId,
      toggleStatus,
      setVisibleStatuses,
      setMetastableThresholdMev,
      setEnergyRange,
      setTernaryViewMode,
    }),
    [
      selectedId,
      visibleStatuses,
      metastableThresholdMev,
      energyRange,
      ternaryViewMode,
      setSelectedId,
      setHoveredId,
      toggleStatus,
      setVisibleStatuses,
      setMetastableThresholdMev,
      setEnergyRange,
      setTernaryViewMode,
    ],
  );

  return (
    <PhaseDiagramStableContext.Provider value={stableValue}>
      <PhaseDiagramHoverContext.Provider value={hoveredId}>
        {children}
      </PhaseDiagramHoverContext.Provider>
    </PhaseDiagramStableContext.Provider>
  );
}

/**
 * Internal optimization hook subscribing only to stable phase-diagram state & setters
 * so hovering points never forces full React re-renders of 2D/3D phase diagram canvases.
 */
export function usePhaseDiagramStableSync(): PhaseDiagramStableSyncValue | null {
  return useContext(PhaseDiagramStableContext);
}

export function usePhaseDiagramSync(): PhaseDiagramSyncContextValue | null {
  const stable = useContext(PhaseDiagramStableContext);
  const hoveredId = useContext(PhaseDiagramHoverContext);
  return useMemo(() => (stable ? { ...stable, hoveredId } : null), [stable, hoveredId]);
}
