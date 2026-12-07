import { useCallback, useState, type KeyboardEvent } from 'react';
import { formatMessage } from '../../../i18n/registry';
import type { MatsciVizMessages } from '../../../i18n/types';
import { CheckIcon, CloseIcon, EditIcon, ToolbarButton } from '../../../primitives';
import type { NumericRange } from '../../../sync/EnergyRangeSyncProvider';
import type { PhaseStatusKey, PhaseStatusVisibility } from '../../../sync/PhaseDiagramSyncProvider';
import type { MatsciVizThemeTokens } from '../../../theme/types';

export const PHASE_THRESHOLD_MIN_MEV = 0;
export const PHASE_THRESHOLD_MAX_MEV = 200;

export function formatThresholdText(mev: number): string {
  return Number.isInteger(mev) ? String(mev) : mev.toFixed(1);
}

export function getPhaseStatusColor(status: PhaseStatusKey, theme: MatsciVizThemeTokens): string {
  switch (status) {
    case 'stable':
      return theme.phaseStable;
    case 'metastable':
      return theme.phaseMetastable;
    case 'other':
      return theme.phaseOther;
  }
}

export function getPhaseStatusLabel(
  status: PhaseStatusKey,
  thresholdMev: number,
  messages: MatsciVizMessages,
): string {
  const threshold = formatThresholdText(thresholdMev);
  switch (status) {
    case 'stable':
      return messages.phaseDiagram.stableStructures;
    case 'metastable':
      return formatMessage(messages.phaseDiagram.metastableStructures, { threshold });
    case 'other':
      return formatMessage(messages.phaseDiagram.otherStructures, { threshold });
  }
}

export function computeAutoPhaseEnergyRange(
  energies: readonly number[],
  fallback: NumericRange = [-1.5, 0.2],
): NumericRange {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const e of energies) {
    if (Number.isFinite(e)) {
      if (e < min) min = e;
      if (e > max) max = e;
    }
  }
  if (min > max) return fallback;
  const span = Math.max(max - min, 0.2);
  const pad = Math.max(span * 0.08, 0.025);
  return [Number((min - pad).toFixed(3)), Number((max + pad).toFixed(3))];
}

export interface PhaseStatusLegendProps {
  visibleStatuses: PhaseStatusVisibility;
  thresholdMev: number;
  onToggleStatus: (status: PhaseStatusKey) => void;
  theme: MatsciVizThemeTokens;
  messages: MatsciVizMessages;
}

const ORDERED_STATUSES: readonly PhaseStatusKey[] = ['stable', 'metastable', 'other'];

export function PhaseStatusLegend({
  visibleStatuses,
  thresholdMev,
  onToggleStatus,
  theme,
  messages,
}: PhaseStatusLegendProps) {
  return (
    <div
      data-slot="phase-status-legend"
      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}
    >
      {ORDERED_STATUSES.map((status) => {
        const active = visibleStatuses[status];
        const color = getPhaseStatusColor(status, theme);
        const isFilled = status === 'stable';
        return (
          <button
            key={status}
            type="button"
            data-slot="legend-chip"
            data-active={active ? 'true' : 'false'}
            aria-pressed={active}
            onClick={() => onToggleStatus(status)}
          >
            <span
              aria-hidden="true"
              style={{
                width: 9,
                height: 9,
                borderRadius: '9999px',
                background: isFilled ? color : theme.surface,
                border: `2px solid ${color}`,
                flexShrink: 0,
              }}
            />
            {getPhaseStatusLabel(status, thresholdMev, messages)}
          </button>
        );
      })}
    </div>
  );
}

export interface MetastableThresholdEditorProps {
  valueMev: number;
  onChangeMev: (mev: number) => void;
  messages: MatsciVizMessages;
  minMev?: number;
  maxMev?: number;
}

export function MetastableThresholdEditor({
  valueMev,
  onChangeMev,
  messages,
  minMev = PHASE_THRESHOLD_MIN_MEV,
  maxMev = PHASE_THRESHOLD_MAX_MEV,
}: MetastableThresholdEditorProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => formatThresholdText(valueMev));

  const startEditing = useCallback(() => {
    setDraft(formatThresholdText(valueMev));
    setEditing(true);
  }, [valueMev]);

  const commit = useCallback(() => {
    const parsed = Number(draft);
    setEditing(false);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(minMev, Math.min(maxMev, parsed));
    if (clamped !== valueMev) {
      onChangeMev(clamped);
    }
  }, [draft, maxMev, minMev, onChangeMev, valueMev]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        commit();
      } else if (event.key === 'Escape') {
        setEditing(false);
      }
    },
    [commit],
  );

  if (!editing) {
    return (
      <ToolbarButton
        icon={<EditIcon />}
        tooltip={messages.phaseDiagram.editThreshold}
        onClick={startEditing}
      >
        {`${messages.phaseDiagram.metastableThresholdLabel}: ${formatThresholdText(valueMev)} ${messages.phaseDiagram.metastableThresholdUnit}`}
      </ToolbarButton>
    );
  }

  return (
    <div data-slot="range-input-group">
      <span>{messages.phaseDiagram.metastableThresholdLabel}</span>
      <input
        type="number"
        min={minMev}
        max={maxMev}
        step={5}
        data-slot="range-input"
        aria-label={messages.phaseDiagram.metastableThresholdLabel}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
      />
      <span>{messages.phaseDiagram.metastableThresholdUnit}</span>
      <ToolbarButton icon={<CheckIcon />} tooltip={messages.common.apply} onClick={commit} />
      <ToolbarButton
        icon={<CloseIcon />}
        tooltip={messages.common.cancel}
        onClick={() => setEditing(false)}
      />
    </div>
  );
}
