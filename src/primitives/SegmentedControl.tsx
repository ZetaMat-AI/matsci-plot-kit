import { clsx } from 'clsx';
import { useCallback, type KeyboardEvent } from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  className,
}: SegmentedControlProps<T>) {
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const count = options.length;
      for (let offset = 1; offset <= count; offset += 1) {
        const nextIndex = (currentIndex + step * offset + count) % count;
        const candidate = options[nextIndex];
        if (candidate && !candidate.disabled) {
          event.preventDefault();
          if (candidate.value !== value) {
            onChange(candidate.value);
          }
          const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
            'button[data-slot="segmented-option"]',
          );
          buttons?.[nextIndex]?.focus();
          return;
        }
      }
    },
    [onChange, options, value],
  );

  return (
    <fieldset aria-label={ariaLabel} data-slot="segmented" className={clsx(className)}>
      {options.map((option, index) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isActive}
            disabled={option.disabled}
            data-slot="segmented-option"
            data-active={isActive ? 'true' : undefined}
            onClick={() => {
              if (!isActive && !option.disabled) {
                onChange(option.value);
              }
            }}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {option.label}
          </button>
        );
      })}
    </fieldset>
  );
}
