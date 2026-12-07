import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { NumericRange } from './EnergyRangeSyncProvider';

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

const PhaseDiagramSyncContext = createContext<PhaseDiagramSyncContextValue | null>(null);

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

  const setSelectedId = useCallback(
    (id: string | null) => {
      if (controlledSelectedId === undefined) setUncontrolledSelected(id);
      onSelectedIdChange?.(id);
    },
    [controlledSelectedId, onSelectedIdChange],
  );

  const setHoveredId = useCallback(
    (id: string | null) => {
      if (controlledHoveredId === undefined) setUncontrolledHovered(id);
      onHoveredIdChange?.(id);
    },
    [controlledHoveredId, onHoveredIdChange],
  );

  const setVisibleStatuses = useCallback(
    (next: PhaseStatusVisibility) => {
      if (!next.stable && !next.metastable && !next.other) return;
      if (controlledVisibleStatuses === undefined) setUncontrolledStatuses(next);
      onVisibleStatusesChange?.(next);
    },
    [controlledVisibleStatuses, onVisibleStatusesChange],
  );

  const toggleStatus = useCallback(
    (status: PhaseStatusKey) => {
      const next: PhaseStatusVisibility = {
        ...visibleStatuses,
        [status]: !visibleStatuses[status],
      };
      setVisibleStatuses(next);
    },
    [visibleStatuses, setVisibleStatuses],
  );

  const setMetastableThresholdMev = useCallback(
    (mev: number) => {
      if (!Number.isFinite(mev)) return;
      if (controlledThreshold === undefined) setUncontrolledThreshold(mev);
      onMetastableThresholdMevChange?.(mev);
    },
    [controlledThreshold, onMetastableThresholdMevChange],
  );

  const setEnergyRange = useCallback(
    (range: NumericRange | null) => {
      if (controlledEnergyRange === undefined) setUncontrolledEnergyRange(range);
      onEnergyRangeChange?.(range);
    },
    [controlledEnergyRange, onEnergyRangeChange],
  );

  const setTernaryViewMode = useCallback(
    (mode: TernaryViewMode) => {
      if (controlledTernaryMode === undefined) setUncontrolledTernaryMode(mode);
      onTernaryViewModeChange?.(mode);
    },
    [controlledTernaryMode, onTernaryViewModeChange],
  );

  const value = useMemo<PhaseDiagramSyncContextValue>(
    () => ({
      selectedId,
      hoveredId,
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
      hoveredId,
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
    <PhaseDiagramSyncContext.Provider value={value}>{children}</PhaseDiagramSyncContext.Provider>
  );
}

export function usePhaseDiagramSync(): PhaseDiagramSyncContextValue | null {
  return useContext(PhaseDiagramSyncContext);
}
