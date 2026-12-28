import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { areNumericRangesEqual, type NumericRange } from './rangeUtils';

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

export type OpticalStableSyncValue = Omit<OpticalSyncContextValue, 'hoverX'>;

const OpticalStableContext = createContext<OpticalStableSyncValue | null>(null);
const OpticalHoverContext = createContext<number | null>(null);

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
  const xUnit = controlledUnit !== undefined ? controlledUnit : uncontrolledUnit;

  const [uncontrolledRangeState, setUncontrolledRangeState] = useState<{
    unit: OpticalAxisUnit;
    value: NumericRange | null;
  }>(() => ({ unit: xUnit, value: defaultXRange }));
  const [uncontrolledHoverState, setUncontrolledHoverState] = useState<{
    unit: OpticalAxisUnit;
    value: number | null;
  }>(() => ({ unit: xUnit, value: null }));

  const uncontrolledRange =
    uncontrolledRangeState.unit === xUnit ? uncontrolledRangeState.value : null;
  const uncontrolledHover =
    uncontrolledHoverState.unit === xUnit ? uncontrolledHoverState.value : null;

  const xRange = controlledRange !== undefined ? controlledRange : uncontrolledRange;
  const hoverX = controlledHover !== undefined ? controlledHover : uncontrolledHover;

  const stateRef = useRef({ xUnit, xRange, hoverX });
  useLayoutEffect(() => {
    stateRef.current = { xUnit, xRange, hoverX };
  });

  const setXUnit = useCallback(
    (next: OpticalAxisUnit) => {
      if (stateRef.current.xUnit === next) return;
      stateRef.current.xUnit = next;
      stateRef.current.xRange = null;
      stateRef.current.hoverX = null;
      if (controlledUnit === undefined) {
        setUncontrolledUnit(next);
      }
      if (controlledRange === undefined) {
        setUncontrolledRangeState({ unit: next, value: null });
      }
      if (controlledHover === undefined) {
        setUncontrolledHoverState({ unit: next, value: null });
      }
      onXUnitChange?.(next);
      onXRangeChange?.(null);
      onHoverXChange?.(null);
    },
    [
      controlledHover,
      controlledUnit,
      controlledRange,
      onHoverXChange,
      onXUnitChange,
      onXRangeChange,
    ],
  );

  const setXRange = useCallback(
    (next: NumericRange | null) => {
      if (areNumericRangesEqual(stateRef.current.xRange, next)) return;
      stateRef.current.xRange = next;
      if (controlledRange === undefined) {
        const activeUnit = stateRef.current.xUnit;
        setUncontrolledRangeState((prev) =>
          prev.unit === activeUnit && areNumericRangesEqual(prev.value, next)
            ? prev
            : { unit: activeUnit, value: next },
        );
      }
      onXRangeChange?.(next);
    },
    [controlledRange, onXRangeChange],
  );

  const setHoverX = useCallback(
    (next: number | null) => {
      if (Object.is(stateRef.current.hoverX, next)) return;
      stateRef.current.hoverX = next;
      if (controlledHover === undefined) {
        const activeUnit = stateRef.current.xUnit;
        setUncontrolledHoverState((prev) =>
          prev.unit === activeUnit && Object.is(prev.value, next)
            ? prev
            : { unit: activeUnit, value: next },
        );
      }
      onHoverXChange?.(next);
    },
    [controlledHover, onHoverXChange],
  );

  const resetXRange = useCallback(() => {
    setXRange(defaultXRange);
  }, [defaultXRange, setXRange]);

  const stableValue = useMemo<OpticalStableSyncValue>(
    () => ({
      xUnit,
      xRange,
      setXUnit,
      setXRange,
      setHoverX,
      resetXRange,
    }),
    [xUnit, xRange, setXUnit, setXRange, setHoverX, resetXRange],
  );

  return (
    <OpticalStableContext.Provider value={stableValue}>
      <OpticalHoverContext.Provider value={hoverX}>{children}</OpticalHoverContext.Provider>
    </OpticalStableContext.Provider>
  );
}

/**
 * Internal optimization hook subscribing only to stable optical axis state (`xUnit`, `xRange`)
 * so toolbars never re-render on pointer hover.
 */
export function useOpticalStableSync(): OpticalStableSyncValue | null {
  return useContext(OpticalStableContext);
}

export function useOpticalSync(): OpticalSyncContextValue | null {
  const stable = useContext(OpticalStableContext);
  const hoverX = useContext(OpticalHoverContext);
  return useMemo(() => (stable ? { ...stable, hoverX } : null), [stable, hoverX]);
}
