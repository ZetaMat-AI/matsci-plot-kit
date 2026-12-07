import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

// @agent-extract-start:mechanical-sync-types
export interface MechanicalAngleSyncContextValue {
  activeAngle: number | null;
  pinnedAngle: number | null;
  setActiveAngle: (angle: number | null) => void;
  setPinnedAngle: (angle: number | null) => void;
}

export interface MechanicalAngleSyncProviderProps {
  activeAngle?: number | null;
  onActiveAngleChange?: (angle: number | null) => void;
  pinnedAngle?: number | null;
  onPinnedAngleChange?: (angle: number | null) => void;
  children: ReactNode;
}
// @agent-extract-end:mechanical-sync-types

const MechanicalAngleSyncContext = createContext<MechanicalAngleSyncContextValue | null>(null);

export function MechanicalAngleSyncProvider({
  activeAngle: controlledActive,
  onActiveAngleChange,
  pinnedAngle: controlledPinned,
  onPinnedAngleChange,
  children,
}: MechanicalAngleSyncProviderProps) {
  const [uncontrolledActive, setUncontrolledActive] = useState<number | null>(null);
  const [uncontrolledPinned, setUncontrolledPinned] = useState<number | null>(null);

  const activeAngle = controlledActive !== undefined ? controlledActive : uncontrolledActive;
  const pinnedAngle = controlledPinned !== undefined ? controlledPinned : uncontrolledPinned;

  const setActiveAngle = useCallback(
    (next: number | null) => {
      if (controlledActive === undefined) {
        setUncontrolledActive(next);
      }
      onActiveAngleChange?.(next);
    },
    [controlledActive, onActiveAngleChange],
  );

  const setPinnedAngle = useCallback(
    (next: number | null) => {
      if (controlledPinned === undefined) {
        setUncontrolledPinned(next);
      }
      onPinnedAngleChange?.(next);
    },
    [controlledPinned, onPinnedAngleChange],
  );

  const value = useMemo<MechanicalAngleSyncContextValue>(
    () => ({
      activeAngle,
      pinnedAngle,
      setActiveAngle,
      setPinnedAngle,
    }),
    [activeAngle, pinnedAngle, setActiveAngle, setPinnedAngle],
  );

  return (
    <MechanicalAngleSyncContext.Provider value={value}>
      {children}
    </MechanicalAngleSyncContext.Provider>
  );
}

export function useMechanicalAngleSync(): MechanicalAngleSyncContextValue | null {
  return useContext(MechanicalAngleSyncContext);
}
