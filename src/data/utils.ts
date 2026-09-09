import type { ChartAxisTick } from "./types";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function toFiniteNumber(value: unknown, fallback: number | null = null): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;
  if (typeof value === "string" && value.trim()) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }
  return fallback;
}

export function toNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => toFiniteNumber(item, null))
    .filter((item): item is number => item !== null);
}

export function formatChartNumber(value: unknown, digits = 3): string {
  const number = toFiniteNumber(value, null);
  return number === null ? "-" : number.toFixed(digits);
}

export function unwrapData(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) return {};
  if (isRecord(value.data)) return value.data;
  return value;
}

export function normalizeKey(value: string): string {
  return value.replaceAll(/[^a-zA-Z0-9]/g, "").toLowerCase();
}

export function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

export function buildLabelTicks(
  x: number[],
  branches: unknown,
  labels: unknown,
  kpoints: unknown,
): ChartAxisTick[] {
  const directLabels = Array.isArray(labels)
    ? labels.map((value) => String(value))
    : Array.isArray(kpoints)
      ? kpoints.map((value) => (isRecord(value) ? String(value.label ?? value.name ?? "") : String(value)))
      : [];
  const branchValues = Array.isArray(branches)
    ? branches
        .map((value) => toFiniteNumber(isRecord(value) ? value.value ?? value.index : value, null))
        .filter((value): value is number => value !== null)
    : [];

  if (directLabels.length && x.length) {
    if (directLabels.length === x.length) {
      return compressTicks(x.map((value, index) => ({ value, label: directLabels[index] })));
    }
    const interval = x.length / Math.max(directLabels.length - 1, 1);
    return directLabels.map((label, index) => ({
      value: x[Math.min(Math.round(index * interval), x.length - 1)] ?? index,
      label,
    }));
  }

  if (branchValues.length) {
    return compressTicks(
      branchValues.map((value, index) => ({
        value,
        label: directLabels[index] ?? "",
      })),
    );
  }

  return [];
}

function compressTicks(ticks: ChartAxisTick[]): ChartAxisTick[] {
  const result: ChartAxisTick[] = [];
  for (const tick of ticks) {
    const previous = result.at(-1);
    if (!previous || previous.value !== tick.value || previous.label !== tick.label) result.push(tick);
  }
  return result;
}

export function getNumericRange(values: number[], fallback: [number, number]): [number, number] {
  const finiteValues = values.filter(Number.isFinite);
  if (!finiteValues.length) return fallback;
  const min = Math.min(...finiteValues);
  const max = Math.max(...finiteValues);
  if (min === max) return [min - 1, max + 1];
  const padding = Math.max((max - min) * 0.04, 0.1);
  return [min - padding, max + padding];
}

export function getDosMax(values: number[]): number {
  const max = Math.max(...values.filter(Number.isFinite), 1);
  return max * 1.08;
}
