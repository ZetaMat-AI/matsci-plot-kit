import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { NumericRange } from './EnergyRangeSyncProvider';

// @agent-extract-start:optical-sync-types
export type OpticalAxisUnit = 'ev' | 'nm';

export interface OpticalSyncContextValue {
  xUnit: OpticalAxisUnit;
  xRange: NumericRange | null;
  hoverX: number | null;
  setXUnit: (unit: OpticalAxisUnit) => void;
  setXRange: (range: NumericRange | null) => void;
  setHoverX: (value: number | null) => void;
  resetXRange: () => void;
}

export interface OpticalSyncProviderProps {
  xUnit?: OpticalAxisUnit;
  defaultXUnit?: OpticalAxisUnit;
  onXUnitChange?: (unit: OpticalAxisUnit) => void;
  xRange?: NumericRange | null;
  defaultXRange?: NumericRange | null;
  onXRangeChange?: (range: NumericRange | null) => void;
  hoverX?: number | null;
  onHoverXChange?: (value: number | null) => void;
  children: ReactNode;
}
// @agent-extract-end:optical-sync-types

const OpticalSyncContext = createContext<OpticalSyncContextValue | null>(null);

export function OpticalSyncProvider({
  xUnit: controlledUnit,
  defaultXUnit = 'ev',
  onXUnitChange,
  xRange: controlledRange,
  defaultXRange = null,
  onXRangeChange,
  hoverX: controlledHover,
  onHoverXChange,
  children,
}: OpticalSyncProviderProps) {
  const [uncontrolledUnit, setUncontrolledUnit] = useState<OpticalAxisUnit>(defaultXUnit);
  const [uncontrolledRange, setUncontrolledRange] = useState<NumericRange | null>(defaultXRange);
  const [uncontrolledHover, setUncontrolledHover] = useState<number | null>(null);

  const xUnit = controlledUnit !== undefined ? controlledUnit : uncontrolledUnit;
  const xRange = controlledRange !== undefined ? controlledRange : uncontrolledRange;
  const hoverX = controlledHover !== undefined ? controlledHover : uncontrolledHover;

  const setXUnit = useCallback(
    (next: OpticalAxisUnit) => {
      if (controlledUnit === undefined) {
        setUncontrolledUnit(next);
      }
      if (controlledRange === undefined) {
        setUncontrolledRange(null);
      }
      onXUnitChange?.(next);
      onXRangeChange?.(null);
    },
    [controlledUnit, controlledRange, onXUnitChange, onXRangeChange],
  );

  const setXRange = useCallback(
    (next: NumericRange | null) => {
      if (controlledRange === undefined) {
        setUncontrolledRange(next);
      }
      onXRangeChange?.(next);
    },
    [controlledRange, onXRangeChange],
  );

  const setHoverX = useCallback(
    (next: number | null) => {
      if (controlledHover === undefined) {
        setUncontrolledHover(next);
      }
      onHoverXChange?.(next);
    },
    [controlledHover, onHoverXChange],
  );

  const resetXRange = useCallback(() => {
    setXRange(defaultXRange);
  }, [defaultXRange, setXRange]);

  const value = useMemo<OpticalSyncContextValue>(
    () => ({
      xUnit,
      xRange,
      hoverX,
      setXUnit,
      setXRange,
      setHoverX,
      resetXRange,
    }),
    [xUnit, xRange, hoverX, setXUnit, setXRange, setHoverX, resetXRange],
  );

  return <OpticalSyncContext.Provider value={value}>{children}</OpticalSyncContext.Provider>;
}

export function useOpticalSync(): OpticalSyncContextValue | null {
  return useContext(OpticalSyncContext);
}
