import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { formatMessage } from '../../../i18n/registry';
import type { MatsciPlotMessages } from '../../../i18n/types';
import { CheckIcon, CloseIcon, EditIcon, ToolbarButton } from '../../../primitives';
import type { PhaseStabilityStatus } from '../../../schemas/phaseDiagram';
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

/**
 * Formats energy above hull (eV/atom) so small positive values (< 0.001) retain precision
 * instead of displaying as `0.000`.
 */
export function formatEnergyAboveHull(value: number): string {
  if (!Number.isFinite(value)) return '0.000';
  if (value > 0 && value < 0.001) return value.toPrecision(3);
  return value.toFixed(3);
}

/**
 * Dynamically classifies a phase point against the active metastable threshold (meV/atom)
 * so editing `metastableThresholdMev` immediately re-buckets points without mutating input data.
 */
export function classifyPhasePointStatus(
  point: {
    status: PhaseStabilityStatus;
    energyAboveHull: number;
    hullVertex?: boolean;
  },
  thresholdMev: number,
): PhaseStatusKey {
  if (point.status === 'stable' || point.hullVertex || point.energyAboveHull <= 1e-6) {
    return 'stable';
  }
  const thresholdEv = Math.max(0, thresholdMev) / 1000;
  return point.energyAboveHull <= thresholdEv + 1e-9 ? 'metastable' : 'other';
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

  // Sync localThreshold when a new dataset provides a different default threshold
  const prevDataThresholdRef = useRef(dataThresholdMev);
  useEffect(() => {
    if (dataThresholdMev !== undefined && dataThresholdMev !== prevDataThresholdRef.current) {
      setLocalThreshold(dataThresholdMev);
    }
    prevDataThresholdRef.current = dataThresholdMev;
  }, [dataThresholdMev]);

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
      : (sync?.metastableThresholdMev ?? localThreshold);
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
      // Match ml2ddb-frontend: toggling off the last remaining status resets all statuses to visible
      const normalized =
        !next.stable && !next.metastable && !next.other ? DEFAULT_PHASE_STATUS_VISIBILITY : next;
      if (controlledStatuses === undefined) {
        if (sync) sync.setVisibleStatuses(normalized);
        else setLocalStatuses(normalized);
      }
      onVisibleStatusesChange?.(normalized);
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
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const startEditing = useCallback(() => {
    setDraft(formatThresholdText(valueMev));
    setEditing(true);
  }, [valueMev]);

  const trimmed = draft.trim();
  const parsedDraft = trimmed === '' ? Number.NaN : Number(trimmed);
  const isInvalid = !Number.isFinite(parsedDraft) || parsedDraft < minMev || parsedDraft > maxMev;

  const commit = useCallback(() => {
    const clean = draft.trim();
    const parsed = clean === '' ? Number.NaN : Number(clean);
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
        event.preventDefault();
        commit();
      } else if (event.key === 'Escape') {
        event.preventDefault();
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
        ref={inputRef}
        type="number"
        min={minMev}
        max={maxMev}
        step={1}
        data-slot="range-input"
        aria-label={messages.phaseDiagram.metastableThresholdLabel}
        aria-invalid={isInvalid || undefined}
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
