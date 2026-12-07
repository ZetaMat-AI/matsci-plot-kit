import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export type NumericRange = readonly [number, number];

export interface EnergyRangeSyncContextValue {
  yRange: NumericRange | null;
  hoverEnergy: number | null;
  setYRange: (range: NumericRange | null) => void;
  setHoverEnergy: (energy: number | null) => void;
  resetYRange: () => void;
}

export interface EnergyRangeSyncProviderProps {
  /** Controlled shared energy/frequency range [min, max]. */
  yRange?: NumericRange | null;
  /** Default initial range when uncontrolled. */
  defaultYRange?: NumericRange | null;
  /** Fires when any linked Band/DOS or Phonon chart zooms or resets Y range. */
  onYRangeChange?: (range: NumericRange | null) => void;
  /** Controlled shared hover energy/frequency value. */
  hoverEnergy?: number | null;
  /** Fires when pointer hovers an energy/frequency level in any linked chart. */
  onHoverEnergyChange?: (energy: number | null) => void;
  children: ReactNode;
}

const EnergyRangeSyncContext = createContext<EnergyRangeSyncContextValue | null>(null);

export function EnergyRangeSyncProvider({
  yRange: controlledRange,
  defaultYRange = null,
  onYRangeChange,
  hoverEnergy: controlledHover,
  onHoverEnergyChange,
  children,
}: EnergyRangeSyncProviderProps) {
  const [uncontrolledRange, setUncontrolledRange] = useState<NumericRange | null>(defaultYRange);
  const [uncontrolledHover, setUncontrolledHover] = useState<number | null>(null);

  const yRange = controlledRange !== undefined ? controlledRange : uncontrolledRange;
  const hoverEnergy = controlledHover !== undefined ? controlledHover : uncontrolledHover;

  const setYRange = useCallback(
    (next: NumericRange | null) => {
      if (controlledRange === undefined) {
        setUncontrolledRange(next);
      }
      onYRangeChange?.(next);
    },
    [controlledRange, onYRangeChange],
  );

  const setHoverEnergy = useCallback(
    (next: number | null) => {
      if (controlledHover === undefined) {
        setUncontrolledHover(next);
      }
      onHoverEnergyChange?.(next);
    },
    [controlledHover, onHoverEnergyChange],
  );

  const resetYRange = useCallback(() => {
    setYRange(defaultYRange);
  }, [defaultYRange, setYRange]);

  const value = useMemo<EnergyRangeSyncContextValue>(
    () => ({
      yRange,
      hoverEnergy,
      setYRange,
      setHoverEnergy,
      resetYRange,
    }),
    [yRange, hoverEnergy, setYRange, setHoverEnergy, resetYRange],
  );

  return (
    <EnergyRangeSyncContext.Provider value={value}>{children}</EnergyRangeSyncContext.Provider>
  );
}

export function useEnergyRangeSync(): EnergyRangeSyncContextValue | null {
  return useContext(EnergyRangeSyncContext);
}
