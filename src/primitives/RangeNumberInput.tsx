import { useCallback, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { clsx } from 'clsx';
import type { NumericRange } from '../sync/EnergyRangeSyncProvider';

export interface RangeNumberInputProps {
  label?: string;
  unit?: string;
  value: NumericRange;
  onCommit: (next: NumericRange) => void;
  min?: number;
  max?: number;
  minPlaceholder?: string;
  maxPlaceholder?: string;
  step?: number;
  className?: string;
}

function formatInputValue(value: number): string {
  if (!Number.isFinite(value)) return '';
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)));
}

function parseStrictFiniteNumber(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

/**
 * Draft-buffered numeric range editor that commits ONLY on blur (leaving the group) or Enter
 * so intermediate keystrokes or Tab navigation between Min/Max never prematurely discard edits.
 */
export function RangeNumberInput({
  label,
  unit,
  value,
  onCommit,
  min: boundMin,
  max: boundMax,
  minPlaceholder = 'Min',
  maxPlaceholder = 'Max',
  step = 0.5,
  className,
}: RangeNumberInputProps) {
  const [draft, setDraft] = useState<{ min: string; max: string } | null>(null);
  const groupRef = useRef<HTMLDivElement | null>(null);
  const skipNextBlurRef = useRef(false);

  const displayedMin = draft ? draft.min : formatInputValue(value[0]);
  const displayedMax = draft ? draft.max : formatInputValue(value[1]);

  const draftInvalid = (() => {
    if (!draft) return false;
    const pMin = parseStrictFiniteNumber(draft.min);
    const pMax = parseStrictFiniteNumber(draft.max);
    if (!Number.isFinite(pMin) || !Number.isFinite(pMax) || pMin >= pMax) return true;
    if (boundMin !== undefined && pMin < boundMin) return true;
    if (boundMax !== undefined && pMax > boundMax) return true;
    return false;
  })();

  const commit = useCallback(() => {
    if (!draft) return;
    let parsedMin = parseStrictFiniteNumber(draft.min);
    let parsedMax = parseStrictFiniteNumber(draft.max);
    setDraft(null);
    if (!Number.isFinite(parsedMin) || !Number.isFinite(parsedMax)) {
      return;
    }
    if (boundMin !== undefined) parsedMin = Math.max(boundMin, parsedMin);
    if (boundMax !== undefined) parsedMax = Math.min(boundMax, parsedMax);
    if (parsedMin >= parsedMax) {
      return;
    }
    if (parsedMin === value[0] && parsedMax === value[1]) {
      return;
    }
    onCommit([parsedMin, parsedMax]);
  }, [boundMax, boundMin, draft, onCommit, value]);

  const handleBlur = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      if (skipNextBlurRef.current) {
        skipNextBlurRef.current = false;
        return;
      }
      // Keep draft alive when tabbing between the Min and Max inputs inside the same group
      const nextTarget = event.relatedTarget as Node | null;
      if (nextTarget && groupRef.current?.contains(nextTarget)) {
        return;
      }
      commit();
    },
    [commit],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        skipNextBlurRef.current = true;
        commit();
        event.currentTarget.blur();
      } else if (event.key === 'Escape') {
        skipNextBlurRef.current = true;
        setDraft(null);
        event.currentTarget.blur();
      }
    },
    [commit],
  );

  return (
    <div ref={groupRef} data-slot="range-input-group" className={clsx(className)}>
      {label ? <span>{label}</span> : null}
      <input
        type="number"
        step={step}
        min={boundMin}
        max={boundMax}
        data-slot="range-input"
        aria-label={minPlaceholder}
        aria-invalid={draftInvalid || undefined}
        placeholder={minPlaceholder}
        value={displayedMin}
        onFocus={() =>
          setDraft(
            (prev) => prev ?? { min: formatInputValue(value[0]), max: formatInputValue(value[1]) },
          )
        }
        onChange={(e) =>
          setDraft((prev) => ({
            min: e.target.value,
            max: prev ? prev.max : formatInputValue(value[1]),
          }))
        }
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
      />
      <span aria-hidden="true">–</span>
      <input
        type="number"
        step={step}
        min={boundMin}
        max={boundMax}
        data-slot="range-input"
        aria-label={maxPlaceholder}
        aria-invalid={draftInvalid || undefined}
        placeholder={maxPlaceholder}
        value={displayedMax}
        onFocus={() =>
          setDraft(
            (prev) => prev ?? { min: formatInputValue(value[0]), max: formatInputValue(value[1]) },
          )
        }
        onChange={(e) =>
          setDraft((prev) => ({
            min: prev ? prev.min : formatInputValue(value[0]),
            max: e.target.value,
          }))
        }
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
      />
      {unit ? <span>{unit}</span> : null}
    </div>
  );
}
