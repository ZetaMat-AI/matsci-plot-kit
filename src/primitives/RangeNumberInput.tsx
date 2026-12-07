import { useCallback, useState, type KeyboardEvent } from 'react';
import { clsx } from 'clsx';
import type { NumericRange } from '../sync/EnergyRangeSyncProvider';

export interface RangeNumberInputProps {
  label?: string;
  value: NumericRange;
  onCommit: (next: NumericRange) => void;
  minPlaceholder?: string;
  maxPlaceholder?: string;
  step?: number;
  className?: string;
}

function formatInputValue(value: number): string {
  if (!Number.isFinite(value)) return '';
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)));
}

/**
 * Draft-buffered numeric range editor that commits ONLY on blur or Enter
 * so intermediate keystrokes never trigger chart redraws.
 */
export function RangeNumberInput({
  label,
  value,
  onCommit,
  minPlaceholder = 'Min',
  maxPlaceholder = 'Max',
  step = 0.5,
  className,
}: RangeNumberInputProps) {
  const [draft, setDraft] = useState<{ min: string; max: string } | null>(null);

  const displayedMin = draft ? draft.min : formatInputValue(value[0]);
  const displayedMax = draft ? draft.max : formatInputValue(value[1]);

  const commit = useCallback(() => {
    if (!draft) return;
    const parsedMin = Number(draft.min);
    const parsedMax = Number(draft.max);
    setDraft(null);
    if (!Number.isFinite(parsedMin) || !Number.isFinite(parsedMax) || parsedMin >= parsedMax) {
      return;
    }
    if (parsedMin === value[0] && parsedMax === value[1]) {
      return;
    }
    onCommit([parsedMin, parsedMax]);
  }, [draft, onCommit, value]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        commit();
        event.currentTarget.blur();
      } else if (event.key === 'Escape') {
        setDraft(null);
        event.currentTarget.blur();
      }
    },
    [commit],
  );

  return (
    <div data-slot="range-input-group" className={clsx(className)}>
      {label ? <span>{label}</span> : null}
      <input
        type="number"
        step={step}
        data-slot="range-input"
        aria-label={minPlaceholder}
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
        onBlur={commit}
        onKeyDown={handleKeyDown}
      />
      <span aria-hidden="true">–</span>
      <input
        type="number"
        step={step}
        data-slot="range-input"
        aria-label={maxPlaceholder}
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
        onBlur={commit}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}
