import {
  asRecord,
  buildLabelTicks,
  isRecord,
  toFiniteNumber,
  toNumberArray,
  unwrapData,
} from "./utils";
import type {
  BandSeries,
  BandStructureChartData,
  BandStructurePayload,
  ChartMarker,
  DensityOfStatesChartData,
  DensitySeries,
} from "./types";

export const DEFAULT_ENERGY_WINDOW: [number, number] = [-6, 10];

export interface BandNormalizationOptions {
  normalizeToFermi?: boolean;
  energyWindow?: [number, number];
}

export function normalizeBandStructureData(
  value: unknown,
  options: BandNormalizationOptions = {},
): BandStructureChartData {
  const normalizeToFermi = options.normalizeToFermi ?? true;
  const payload = unwrapData(value) as BandStructurePayload;
  const rawBands = payload.bands;
  const groups = Array.isArray(rawBands)
    ? rawBands
    : isRecord(rawBands)
      ? Object.values(rawBands)
      : [];
  const lines = groups.flatMap((group) => {
    if (!Array.isArray(group)) return [];
    return group.map(toNumberArray).filter((line) => line.length > 0);
  });
  const fallbackLines = [toNumberArray(payload.valence), toNumberArray(payload.conduction)].filter(
    (line) => line.length > 0,
  );
  const sourceLines = lines.length ? lines : fallbackLines;
  if (!sourceLines.length) return { x: [], series: [], ticks: [], markers: [] };

  const fermiEnergy = normalizeToFermi
    ? (toFiniteNumber(payload.efermi ?? payload.fermi_energy, 0) ?? 0)
    : 0;
  const relativeLines = sourceLines.map((line) => line.map((energy) => energy - fermiEnergy));
  const window = options.energyWindow ?? DEFAULT_ENERGY_WINDOW;
  const visibleLines = normalizeToFermi
    ? relativeLines.filter((line) => line.some((energy) => energy >= window[0] && energy <= window[1]))
    : relativeLines;
  const displayLines = visibleLines.length ? visibleLines : relativeLines;
  const length = Math.min(...displayLines.map((line) => line.length));
  if (!length) return { x: [], series: [], ticks: [], markers: [] };

  const x = toNumberArray(payload.distances ?? payload.x);
  const xValues = Array.from({ length }, (_, index) => x[index] ?? index);
  const series: BandSeries[] = displayLines.map((values, index) => ({
    id: `band-${index + 1}`,
    values: values.slice(0, length),
  }));
  const markers = normalizeToFermi ? buildBandEdgeMarkers(relativeLines, x, length) : [];

  return {
    x: xValues,
    series,
    ticks: buildLabelTicks(xValues, payload.branches, payload.labels, payload.kpoints),
    markers,
  };
}

export function normalizeDensityOfStatesData(value: unknown): DensityOfStatesChartData {
  const payload = unwrapData(value) as Record<string, unknown>;
  const pymatgen = normalizePymatgenDos(payload);
  if (pymatgen.energy.length) return pymatgen;

  const seriesRecord = isRecord(payload.series) ? payload.series : payload;
  const energy = toNumberArray(seriesRecord.energy ?? seriesRecord.energies);
  const total = toNumberArray(seriesRecord.total ?? seriesRecord.dos ?? seriesRecord.density);
  if (!energy.length || !total.length) return { energy: [], series: [] };

  const fermiEnergy = toFiniteNumber(payload.efermi ?? payload.fermi_energy, 0) ?? 0;
  const length = Math.min(energy.length, total.length);
  const densitySeries: DensitySeries[] = [
    { id: "total", label: "Total DOS", values: total.slice(0, length), fill: "rgba(75, 85, 99, 0.16)" },
  ];
  const projected = isRecord(seriesRecord.element_projected)
    ? seriesRecord.element_projected
    : isRecord(payload.pdos)
      ? payload.pdos
      : null;
  if (projected) {
    for (const [key, raw] of Object.entries(projected)) {
      const values = toNumberArray(raw).slice(0, length);
      if (values.length) densitySeries.push({ id: key, label: key, values });
    }
  }
  return {
    energy: energy.slice(0, length).map((item) => item - fermiEnergy),
    series: densitySeries,
  };
}

export function normalizePhononData(value: unknown): BandStructureChartData {
  const payload = unwrapData(value);
  if ("bands" in payload || "valence" in payload || "conduction" in payload) {
    return normalizeBandStructureData(payload, { normalizeToFermi: false });
  }
  const rawFrequencies = payload.frequencies ?? payload.frequency ?? payload.values ?? payload.data;
  const rows = Array.isArray(rawFrequencies)
    ? rawFrequencies.length && Array.isArray(rawFrequencies[0])
      ? rawFrequencies.map(toNumberArray).filter((row) => row.length > 0)
      : [toNumberArray(rawFrequencies)]
    : [];
  if (!rows.length) return { x: [], series: [], ticks: [], markers: [] };
  const length = Math.min(...rows.map((row) => row.length));
  const x = toNumberArray(payload.distances ?? payload.x);
  const xValues = Array.from({ length }, (_, index) => x[index] ?? index);
  return {
    x: xValues,
    series: rows.map((values, index) => ({ id: `phonon-${index + 1}`, values: values.slice(0, length) })),
    ticks: buildLabelTicks(xValues, payload.branches, payload.labels, payload.kpoints),
    markers: [],
  };
}

function normalizePymatgenDos(payload: Record<string, unknown>): DensityOfStatesChartData {
  const total = isRecord(payload.t) && isRecord(payload.t.total) ? payload.t.total : null;
  if (!total) return { energy: [], series: [] };
  const energy = extractArray(isRecord(total.energies) ? total.energies : total.energy);
  const density = extractDensity(isRecord(total.densities) ? total.densities : total.density);
  if (!energy.length || !density.length) return { energy: [], series: [] };
  const length = Math.min(energy.length, density.length);
  const fermiEnergy = toFiniteNumber(payload.efermi ?? payload.fermi_energy, 0) ?? 0;
  const series: DensitySeries[] = [{ id: "total", label: "Total DOS", values: density.slice(0, length) }];
  if (isRecord(payload.element)) {
    for (const [key, raw] of Object.entries(payload.element)) {
      if (!isRecord(raw)) continue;
      const values = extractDensity(isRecord(raw.densities) ? raw.densities : raw.density).slice(0, length);
      if (values.length) series.push({ id: key, label: key, values });
    }
  }
  return { energy: energy.slice(0, length).map((item) => item - fermiEnergy), series };
}

function extractArray(value: unknown): number[] {
  return isRecord(value) && Array.isArray(value.array) ? toNumberArray(value.array) : toNumberArray(value);
}

function extractDensity(value: unknown): number[] {
  if (!isRecord(value)) return [];
  return extractArray(value["1"] ?? value["-1"] ?? value);
}

function buildBandEdgeMarkers(lines: number[][], x: number[], length: number): ChartMarker[] {
  let vbm = Number.NEGATIVE_INFINITY;
  let cbm = Number.POSITIVE_INFINITY;
  for (const line of lines) {
    for (const energy of line.slice(0, length)) {
      if (energy <= 0) vbm = Math.max(vbm, energy);
      if (energy >= 0) cbm = Math.min(cbm, energy);
    }
  }
  const markers: ChartMarker[] = [];
  addMarkers(vbm, "VBM");
  addMarkers(cbm, "CBM");
  return markers;

  function addMarkers(energy: number, label: string) {
    if (!Number.isFinite(energy)) return;
    for (const line of lines) {
      line.slice(0, length).forEach((value, index) => {
        if (Math.abs(value - energy) > 1e-7) return;
        const xValue = x[index] ?? index;
        if (markers.some((marker) => marker.x === xValue && marker.y === value)) return;
        if (markers.filter((marker) => marker.label === label).length < 6) {
          markers.push({ x: xValue, y: value, label });
        }
      });
    }
  }
}

export function getScientificYRange(
  band: BandStructureChartData,
  dos?: DensityOfStatesChartData,
  fallback: [number, number] = DEFAULT_ENERGY_WINDOW,
): [number, number] {
  const values = band.series.flatMap((series) => series.values);
  if (dos) values.push(...dos.energy);
  const visible = values.filter((value) => value >= fallback[0] && value <= fallback[1]);
  const source = visible.length ? visible : values;
  if (!source.length) return fallback;
  const min = Math.min(...source);
  const max = Math.max(...source);
  const span = Math.max(max - min, 0.8);
  const padding = Math.max(0.18, Math.min(0.5, span * 0.035));
  return [Math.max(fallback[0], min - padding), Math.min(fallback[1], max + padding)];
}

export function withDefaultScientificData(value: unknown): {
  band: BandStructureChartData;
  dos: DensityOfStatesChartData;
} {
  const record = asRecord(value);
  return {
    band: normalizeBandStructureData(record.band ?? record.bandStructure ?? record),
    dos: normalizeDensityOfStatesData(record.dos ?? record.densityOfStates ?? {}),
  };
}
