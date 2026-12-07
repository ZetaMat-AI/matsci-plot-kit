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

export type EnergyRangeStableSyncValue = Omit<EnergyRangeSyncContextValue, 'hoverEnergy'>;

export function areNumericRangesEqual(
  a: NumericRange | null | undefined,
  b: NumericRange | null | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a[0] === b[0] && a[1] === b[1];
}

const EnergyRangeStableContext = createContext<EnergyRangeStableSyncValue | null>(null);
const EnergyRangeHoverContext = createContext<number | null>(null);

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

  const stateRef = useRef({ yRange, hoverEnergy, frequencyUnit });
  useEffect(() => {
    stateRef.current = { yRange, hoverEnergy, frequencyUnit };
  });

  const setYRange = useCallback(
    (next: NumericRange | null) => {
      if (areNumericRangesEqual(stateRef.current.yRange, next)) return;
      stateRef.current.yRange = next;
      if (controlledRange === undefined) {
        setUncontrolledRange((prev) => (areNumericRangesEqual(prev, next) ? prev : next));
      }
      onYRangeChange?.(next);
    },
    [controlledRange, onYRangeChange],
  );

  const setHoverEnergy = useCallback(
    (next: number | null) => {
      if (Object.is(stateRef.current.hoverEnergy, next)) return;
      stateRef.current.hoverEnergy = next;
      if (controlledHover === undefined) {
        setUncontrolledHover((prev) => (Object.is(prev, next) ? prev : next));
      }
      onHoverEnergyChange?.(next);
    },
    [controlledHover, onHoverEnergyChange],
  );

  const setFrequencyUnit = useCallback(
    (next: PhononFrequencyUnit) => {
      if (stateRef.current.frequencyUnit === next) return;
      stateRef.current.frequencyUnit = next;
      stateRef.current.yRange = null;
      if (controlledUnit === undefined) {
        setUncontrolledUnit(next);
      }
      if (controlledRange === undefined) {
        setUncontrolledRange(null);
      }
      onFrequencyUnitChange?.(next);
      onYRangeChange?.(null);
    },
    [controlledRange, controlledUnit, onFrequencyUnitChange, onYRangeChange],
  );

  const resetYRange = useCallback(() => {
    setYRange(defaultYRange);
  }, [defaultYRange, setYRange]);

  const stableValue = useMemo<EnergyRangeStableSyncValue>(
    () => ({
      yRange,
      frequencyUnit,
      setYRange,
      setHoverEnergy,
      setFrequencyUnit,
      resetYRange,
    }),
    [yRange, frequencyUnit, setYRange, setHoverEnergy, setFrequencyUnit, resetYRange],
  );

  return (
    <EnergyRangeStableContext.Provider value={stableValue}>
      <EnergyRangeHoverContext.Provider value={hoverEnergy}>
        {children}
      </EnergyRangeHoverContext.Provider>
    </EnergyRangeStableContext.Provider>
  );
}

/**
 * Internal optimization hook subscribing only to stable range/unit state & setters
 * (avoids re-rendering charts that do not consume `hoverEnergy`).
 */
export function useEnergyRangeStableSync(): EnergyRangeStableSyncValue | null {
  return useContext(EnergyRangeStableContext);
}

export function useEnergyRangeSync(): EnergyRangeSyncContextValue | null {
  const stable = useContext(EnergyRangeStableContext);
  const hoverEnergy = useContext(EnergyRangeHoverContext);
  return useMemo(() => (stable ? { ...stable, hoverEnergy } : null), [stable, hoverEnergy]);
}
