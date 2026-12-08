import { useCallback, useState, type KeyboardEvent } from 'react';
import { formatMessage } from '../../../i18n/registry';
import type { MatsciPlotMessages } from '../../../i18n/types';
import { CheckIcon, CloseIcon, EditIcon, ToolbarButton } from '../../../primitives';
import type { NumericRange } from '../../../sync/EnergyRangeSyncProvider';
import {
  DEFAULT_PHASE_STATUS_VISIBILITY,
  usePhaseDiagramStableSync,
  type PhaseStatusKey,
  type PhaseStatusVisibility,
} from '../../../sync/PhaseDiagramSyncProvider';
import type { MatsciPlotThemeTokens } from '../../../theme/types';

const PHASE_THRESHOLD_MIN_MEV = 0;
const PHASE_THRESHOLD_MAX_MEV = 200;

function formatThresholdText(mev: number): string {
  return Number.isInteger(mev) ? String(mev) : mev.toFixed(1);
}

export function getPhaseStatusColor(status: PhaseStatusKey, theme: MatsciPlotThemeTokens): string {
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
  messages: MatsciPlotMessages,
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
  energies: Iterable<number>,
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

export interface UsePhaseDiagramControlsOptions {
  dataThresholdMev?: number;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  visibleStatuses?: PhaseStatusVisibility;
  onVisibleStatusesChange?: (next: PhaseStatusVisibility) => void;
  metastableThresholdMev?: number;
  onMetastableThresholdMevChange?: (mev: number) => void;
  energyRange?: NumericRange | null;
  onEnergyRangeChange?: (range: NumericRange | null) => void;
}

/**
 * Shared controlled/synced/local state controller for Binary 2D, Ternary 2D, and 3D Phase Diagrams.
 * Subscribes only to stable sync context (excluding `hoveredId`) so pointer hovers never trigger
 * unnecessary chart re-renders.
 */
export function usePhaseDiagramControlsState({
  dataThresholdMev,
  selectedId: controlledSelectedId,
  onSelect,
  visibleStatuses: controlledStatuses,
  onVisibleStatusesChange,
  metastableThresholdMev: controlledThreshold,
  onMetastableThresholdMevChange,
  energyRange: controlledEnergyRange,
  onEnergyRangeChange,
}: UsePhaseDiagramControlsOptions) {
  const sync = usePhaseDiagramStableSync();
  const [localSelectedId, setLocalSelectedId] = useState<string | null>(null);
  const [localStatuses, setLocalStatuses] = useState<PhaseStatusVisibility>(
    DEFAULT_PHASE_STATUS_VISIBILITY,
  );
  const [localThreshold, setLocalThreshold] = useState<number>(() => dataThresholdMev ?? 50);
  const [localEnergyRange, setLocalEnergyRange] = useState<NumericRange | null>(null);

  const selectedId =
    controlledSelectedId !== undefined
      ? controlledSelectedId
      : (sync?.selectedId ?? localSelectedId);
  const visibleStatuses =
    controlledStatuses !== undefined
      ? controlledStatuses
      : (sync?.visibleStatuses ?? localStatuses);
  const thresholdMev =
    controlledThreshold !== undefined
      ? controlledThreshold
      : (sync?.metastableThresholdMev ?? dataThresholdMev ?? localThreshold);
  const energyRange =
    controlledEnergyRange !== undefined
      ? controlledEnergyRange
      : (sync?.energyRange ?? localEnergyRange);

  const commitSelect = useCallback(
    (id: string | null) => {
      if (controlledSelectedId === undefined) {
        if (sync) sync.setSelectedId(id);
        else setLocalSelectedId(id);
      }
      onSelect?.(id);
    },
    [controlledSelectedId, onSelect, sync],
  );

  const commitStatuses = useCallback(
    (next: PhaseStatusVisibility) => {
      if (!next.stable && !next.metastable && !next.other) return;
      if (controlledStatuses === undefined) {
        if (sync) sync.setVisibleStatuses(next);
        else setLocalStatuses(next);
      }
      onVisibleStatusesChange?.(next);
    },
    [controlledStatuses, onVisibleStatusesChange, sync],
  );

  const toggleStatus = useCallback(
    (status: PhaseStatusKey) => {
      commitStatuses({ ...visibleStatuses, [status]: !visibleStatuses[status] });
    },
    [commitStatuses, visibleStatuses],
  );

  const commitThreshold = useCallback(
    (mev: number) => {
      if (controlledThreshold === undefined) {
        if (sync) sync.setMetastableThresholdMev(mev);
        else setLocalThreshold(mev);
      }
      onMetastableThresholdMevChange?.(mev);
    },
    [controlledThreshold, onMetastableThresholdMevChange, sync],
  );

  const commitEnergyRange = useCallback(
    (range: NumericRange | null) => {
      if (controlledEnergyRange === undefined) {
        if (sync) sync.setEnergyRange(range);
        else setLocalEnergyRange(range);
      }
      onEnergyRangeChange?.(range);
    },
    [controlledEnergyRange, onEnergyRangeChange, sync],
  );

  return {
    sync,
    selectedId,
    visibleStatuses,
    thresholdMev,
    energyRange,
    commitSelect,
    commitStatuses,
    toggleStatus,
    commitThreshold,
    commitEnergyRange,
  };
}

export interface PhaseStatusLegendProps {
  visibleStatuses: PhaseStatusVisibility;
  thresholdMev: number;
  onToggleStatus: (status: PhaseStatusKey) => void;
  theme: MatsciPlotThemeTokens;
  messages: MatsciPlotMessages;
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
  messages: MatsciPlotMessages;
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
