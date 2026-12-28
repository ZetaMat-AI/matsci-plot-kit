import type { HighSymmetryTick } from '../../schemas/electronic';
import type { NumericRange } from '../../sync/EnergyRangeSyncProvider';

function parseRangeTuple(range: unknown): NumericRange | null {
  if (!Array.isArray(range) || range.length < 2) return null;
  const min = Number(range[0]);
  const max = Number(range[1]);
  if (Number.isFinite(min) && Number.isFinite(max) && min < max) {
    return [min, max];
  }
  return null;
}

function readSingleAxisRange(
  event: Readonly<Record<string, unknown>>,
  axis: string,
): NumericRange | null {
  const flatRange = parseRangeTuple(event[`${axis}.range`]);
  if (flatRange) return flatRange;

  const nested = event[axis];
  if (nested && typeof nested === 'object' && 'range' in nested) {
    const nestedRange = parseRangeTuple((nested as { range?: unknown }).range);
    if (nestedRange) return nestedRange;
  }

  const r0 = event[`${axis}.range[0]`];
  const r1 = event[`${axis}.range[1]`];
  if (r0 !== undefined && r1 !== undefined) {
    const min = Number(r0);
    const max = Number(r1);
    if (Number.isFinite(min) && Number.isFinite(max) && min < max) {
      return [min, max];
    }
  }
  return null;
}

/**
 * Parses a Plotly `plotly_relayout` event for a numeric range update or autorange reset
 * across one or more axis names (e.g., `['yaxis', 'yaxis2']` or `['xaxis']`).
 * When `currentRange` is provided and multiple axes report ranges in the same event,
 * prioritizes the axis whose range actually changed.
 */
export function extractRelayoutAxisRange(
  event: Readonly<Record<string, unknown>>,
  axes: readonly string[],
  currentRange?: NumericRange | null,
): NumericRange | 'reset' | null {
  for (const axis of axes) {
    if (event[`${axis}.autorange`] === true) {
      return 'reset';
    }
  }

  const candidates: NumericRange[] = [];
  for (const axis of axes) {
    const parsed = readSingleAxisRange(event, axis);
    if (parsed) candidates.push(parsed);
  }
  if (candidates.length === 0) return null;
  if (currentRange && candidates.length > 1) {
    const changed = candidates.find(
      (candidate) =>
        Math.abs(candidate[0] - currentRange[0]) > 1e-6 ||
        Math.abs(candidate[1] - currentRange[1]) > 1e-6,
    );
    if (changed) return changed;
  }
  return candidates[0];
}

export function extractRelayoutYRange(
  event: Readonly<Record<string, unknown>>,
  currentRange?: NumericRange | null,
): NumericRange | 'reset' | null {
  return extractRelayoutAxisRange(event, ['yaxis', 'yaxis2'], currentRange);
}

export function extractRelayoutXRange(
  event: Readonly<Record<string, unknown>>,
  currentRange?: NumericRange | null,
): NumericRange | 'reset' | null {
  return extractRelayoutAxisRange(event, ['xaxis'], currentRange);
}

function extractFirstPointNumber(
  event: Readonly<Record<string, unknown>>,
  field: 'x' | 'y' | 'theta',
): number | null {
  const points = event.points;
  if (!Array.isArray(points) || points.length === 0) return null;
  const first = points[0] as Record<string, unknown> | undefined;
  const raw = first?.[field];
  const value = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(value) ? value : null;
}

export function extractHoverYValue(event: Readonly<Record<string, unknown>>): number | null {
  return extractFirstPointNumber(event, 'y');
}

export function extractHoverXValue(event: Readonly<Record<string, unknown>>): number | null {
  return extractFirstPointNumber(event, 'x');
}

export function extractHoverPolarAngle(event: Readonly<Record<string, unknown>>): number | null {
  const theta = extractFirstPointNumber(event, 'theta');
  return theta === null ? null : ((theta % 360) + 360) % 360;
}

export function extractClickedPhaseId(event: Readonly<Record<string, unknown>>): string | null {
  const points = event.points;
  if (!Array.isArray(points) || points.length === 0) return null;
  const first = points[0] as { customdata?: unknown } | undefined;
  const customdata = first?.customdata;
  if (Array.isArray(customdata) && typeof customdata[0] === 'string') {
    return customdata[0];
  }
  return null;
}

export function extractClickedPhaseIds(
  event: Readonly<Record<string, unknown>>,
): { primaryId: string; pointId: string | null } | null {
  const points = event.points;
  if (!Array.isArray(points) || points.length === 0) return null;
  const first = points[0] as { customdata?: unknown } | undefined;
  const customdata = first?.customdata;
  if (Array.isArray(customdata) && typeof customdata[0] === 'string') {
    return {
      primaryId: customdata[0],
      pointId: typeof customdata[4] === 'string' ? customdata[4] : null,
    };
  }
  return null;
}

/**
 * Computes a robust 98th-percentile upper extent from a sorted or unsorted non-negative array,
 * preventing isolated spikes from flattening DOS curves. Does not mutate the input array.
 */
export function computeP98Extent(
  values: readonly number[],
  minFloor = 0.1,
  padding = 1.08,
): number {
  if (values.length === 0) return 1;
  const sorted = [...values].sort((a, b) => a - b);
  const p98Index = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98));
  const peak = Math.max(sorted[p98Index], sorted[sorted.length - 1] * 0.65, minFloor);
  return Number((peak * padding).toFixed(4));
}

/**
 * Merges adjacent high-symmetry ticks sharing the same abscissa (`M` + `M` → `M`, `X` + `Y` → `X|Y`).
 */
export function mergeHighSymmetryTicks(
  ticks: readonly HighSymmetryTick[],
  tolerance = 1e-6,
): HighSymmetryTick[] {
  const merged: HighSymmetryTick[] = [];
  for (const tick of ticks) {
    if (!tick.label || !Number.isFinite(tick.position)) continue;
    const previous = merged[merged.length - 1];
    if (previous && Math.abs(previous.position - tick.position) <= tolerance) {
      const parts = previous.label.split('|').filter(Boolean);
      for (const nextPart of tick.label.split('|').filter(Boolean)) {
        if (!parts.includes(nextPart)) parts.push(nextPart);
      }
      previous.label = parts.join('|');
      continue;
    }
    merged.push({ position: tick.position, label: tick.label });
  }
  return merged;
}
