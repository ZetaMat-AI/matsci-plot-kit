import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { PhononFrequencyUnit } from '../schemas/phonon';

// @agent-extract-start:energy-sync-types
export type NumericRange = readonly [number, number];

export interface EnergyRangeSyncContextValue {
  yRange: NumericRange | null;
  hoverEnergy: number | null;
  frequencyUnit?: PhononFrequencyUnit;
  setYRange: (range: NumericRange | null) => void;
  setHoverEnergy: (energy: number | null) => void;
  setFrequencyUnit: (unit: PhononFrequencyUnit) => void;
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
  /** Controlled shared phonon frequency unit ('THz' | 'cm-1'). */
  frequencyUnit?: PhononFrequencyUnit;
  /** Default initial phonon frequency unit when uncontrolled. */
  defaultFrequencyUnit?: PhononFrequencyUnit;
  /** Fires when any linked Phonon chart changes frequency unit. */
  onFrequencyUnitChange?: (unit: PhononFrequencyUnit) => void;
  children: ReactNode;
}
// @agent-extract-end:energy-sync-types

const EnergyRangeSyncContext = createContext<EnergyRangeSyncContextValue | null>(null);

export function EnergyRangeSyncProvider({
  yRange: controlledRange,
  defaultYRange = null,
  onYRangeChange,
  hoverEnergy: controlledHover,
  onHoverEnergyChange,
  frequencyUnit: controlledUnit,
  defaultFrequencyUnit,
  onFrequencyUnitChange,
  children,
}: EnergyRangeSyncProviderProps) {
  const [uncontrolledRange, setUncontrolledRange] = useState<NumericRange | null>(defaultYRange);
  const [uncontrolledHover, setUncontrolledHover] = useState<number | null>(null);
  const [uncontrolledUnit, setUncontrolledUnit] = useState<PhononFrequencyUnit | undefined>(
    defaultFrequencyUnit,
  );

  const yRange = controlledRange !== undefined ? controlledRange : uncontrolledRange;
  const hoverEnergy = controlledHover !== undefined ? controlledHover : uncontrolledHover;
  const frequencyUnit = controlledUnit !== undefined ? controlledUnit : uncontrolledUnit;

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

  const setFrequencyUnit = useCallback(
    (next: PhononFrequencyUnit) => {
      if (controlledUnit === undefined) {
        setUncontrolledUnit(next);
      }
      if (controlledRange === undefined) {
        setUncontrolledRange(null);
      }
      onFrequencyUnitChange?.(next);
    },
    [controlledRange, controlledUnit, onFrequencyUnitChange],
  );

  const resetYRange = useCallback(() => {
    setYRange(defaultYRange);
  }, [defaultYRange, setYRange]);

  const value = useMemo<EnergyRangeSyncContextValue>(
    () => ({
      yRange,
      hoverEnergy,
      frequencyUnit,
      setYRange,
      setHoverEnergy,
      setFrequencyUnit,
      resetYRange,
    }),
    [yRange, hoverEnergy, frequencyUnit, setYRange, setHoverEnergy, setFrequencyUnit, resetYRange],
  );

  return (
    <EnergyRangeSyncContext.Provider value={value}>{children}</EnergyRangeSyncContext.Provider>
  );
}

export function useEnergyRangeSync(): EnergyRangeSyncContextValue | null {
  return useContext(EnergyRangeSyncContext);
}
