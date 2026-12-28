import type {
  BinaryHullSegment,
  BinaryPhaseDiagramData,
  BinaryPhasePoint,
  MulticomponentPhasePoint,
  PhaseDiagramData,
  PhaseHullFacet,
  PhaseStabilityStatus,
  QuaternaryPhaseDiagramData,
  TernaryPhaseDiagramData,
} from '../schemas/phaseDiagram';
import { isPlainRecord, toFiniteNumber, unwrapDatasetPayload, type UnknownRecord } from './utils';

function resolvePhaseStatus(
  rawStatus: unknown,
  stableFlag: unknown,
  eAboveHull: number,
  thresholdEv: number,
): PhaseStabilityStatus {
  if (rawStatus === 'stable' || rawStatus === 'metastable' || rawStatus === 'other') {
    return rawStatus;
  }
  if (stableFlag === true || eAboveHull <= 1e-6) return 'stable';
  if (eAboveHull <= thresholdEv + 1e-9) return 'metastable';
  return 'other';
}

function extractFacets(raw: unknown): PhaseHullFacet[] {
  if (!Array.isArray(raw)) return [];
  const out: PhaseHullFacet[] = [];
  for (const item of raw) {
    if (Array.isArray(item)) {
      const cleaned = item.filter((id): id is string => typeof id === 'string' && id.length > 0);
      if (cleaned.length >= 2) {
        out.push({ pointIds: cleaned });
      }
      continue;
    }
    if (!isPlainRecord(item)) continue;
    const ids = Array.isArray(item.point_ids)
      ? item.point_ids
      : Array.isArray(item.pointIds)
        ? item.pointIds
        : null;
    if (!ids) continue;
    const cleaned = ids.filter((id): id is string => typeof id === 'string' && id.length > 0);
    if (cleaned.length >= 2) {
      out.push({ pointIds: cleaned });
    }
  }
  return out;
}

function extractFractions(record: UnknownRecord, elements: readonly string[]): number[] {
  const rawList = Array.isArray(record.fractions)
    ? record.fractions
    : Array.isArray(record.atomic_fractions)
      ? record.atomic_fractions
      : null;
  if (rawList) {
    const arr = rawList.map((v) => toFiniteNumber(v) ?? 0);
    if (arr.length === elements.length) return arr;
  }
  const fractionMap = isPlainRecord(record.fractions)
    ? record.fractions
    : isPlainRecord(record.composition)
      ? record.composition
      : null;
  if (fractionMap) {
    return elements.map((el) => toFiniteNumber(fractionMap[el]) ?? 0);
  }
  return elements.map(() => 0);
}

interface CommonPhasePointFields {
  id: string;
  materialId?: string;
  formula: string;
  formationEnergy: number;
  energyAboveHull: number;
  status: PhaseStabilityStatus;
  spaceGroup?: string;
  elementReference: boolean;
  hullVertex: boolean;
}

function extractCommonPhasePointFields(
  item: UnknownRecord,
  thresholdEv: number,
): CommonPhasePointFields | null {
  const materialId =
    typeof item.material_id === 'string' && item.material_id
      ? item.material_id
      : typeof item.materialId === 'string' && item.materialId
        ? item.materialId
        : undefined;
  const id =
    typeof item.point_id === 'string' && item.point_id
      ? item.point_id
      : typeof item.id === 'string' && item.id
        ? item.id
        : (materialId ?? (typeof item.structureId === 'string' ? item.structureId : ''));
  if (!id) return null;

  const formationEnergy =
    toFiniteNumber(item.formation_energy_per_atom) ??
    toFiniteNumber(item.formationEnergy) ??
    toFiniteNumber(item.formation);
  if (formationEnergy === null) return null;

  const energyAboveHull =
    toFiniteNumber(item.energy_above_hull) ??
    toFiniteNumber(item.energyAboveHull) ??
    toFiniteNumber(item.above) ??
    0;
  const formula =
    typeof item.formula === 'string' && item.formula
      ? item.formula
      : typeof item.reference_element === 'string'
        ? item.reference_element
        : id;

  return {
    id,
    materialId,
    formula,
    formationEnergy,
    energyAboveHull: Math.max(0, energyAboveHull),
    status: resolvePhaseStatus(item.status, item.stable, energyAboveHull, thresholdEv),
    spaceGroup:
      typeof item.space_group === 'string'
        ? item.space_group
        : typeof item.spaceGroup === 'string'
          ? item.spaceGroup
          : undefined,
    elementReference: Boolean(item.element_reference ?? item.elementReference),
    hullVertex: Boolean(item.hull_vertex ?? item.hullVertex),
  };
}

/**
 * Adapts BOTH `ml2ddb-cloud` `MaterialHullPlotView` (`/materials/hull-analyses/{id}/plot`)
 * AND `PredictionHullView` / `PredictionHullPlotView` (`/materials/prediction/hulls/{id}/result`)
 * into canonical `PhaseDiagramData` (Binary 2D, Ternary 3D/2D, or Quaternary 3D).
 */
export function adaptPhaseDiagramPlot(raw: unknown): PhaseDiagramData | null {
  const unwrapped = unwrapDatasetPayload(raw);
  if (!isPlainRecord(unwrapped)) return null;

  // Unwrap PredictionHullView camelCase wrapper `{ plot: PredictionHullPlotView }` if present
  const plot = isPlainRecord(unwrapped.plot) ? unwrapped.plot : unwrapped;

  const rawSystem = Array.isArray(plot.system)
    ? plot.system
    : Array.isArray(plot.elements)
      ? plot.elements
      : isPlainRecord(plot.analysis) &&
          isPlainRecord(plot.analysis.chemical_system) &&
          Array.isArray(plot.analysis.chemical_system.elements)
        ? plot.analysis.chemical_system.elements
        : [];
  const elements = rawSystem.filter((el): el is string => typeof el === 'string' && el.length > 0);
  const dimension = toFiniteNumber(plot.dimension) ?? elements.length;
  if ((dimension !== 2 && dimension !== 3 && dimension !== 4) || elements.length !== dimension) {
    return null;
  }

  const analysisRecord = isPlainRecord(plot.analysis) ? plot.analysis : null;
  const rawThresholdMev = toFiniteNumber(plot.metastableThresholdMev);
  const thresholdEv =
    toFiniteNumber(plot.metastable_threshold_ev_per_atom) ??
    (analysisRecord ? toFiniteNumber(analysisRecord.metastable_threshold_ev_per_atom) : null) ??
    (rawThresholdMev !== null ? rawThresholdMev / 1000 : 0.05);
  const metastableThresholdMev = Number((thresholdEv * 1000).toFixed(3));
  const energyUnit =
    typeof plot.formation_energy_unit === 'string'
      ? plot.formation_energy_unit
      : typeof plot.energyUnit === 'string'
        ? plot.energyUnit
        : 'eV/atom';

  const rawPoints = Array.isArray(plot.points) ? plot.points : [];

  if (dimension === 2) {
    const xAxisElement =
      typeof plot.x_axis_element === 'string'
        ? plot.x_axis_element
        : typeof plot.xAxisElement === 'string'
          ? plot.xAxisElement
          : isPlainRecord(plot.analysis) &&
              isPlainRecord(plot.analysis.chemical_system) &&
              typeof plot.analysis.chemical_system.x_axis_element === 'string'
            ? plot.analysis.chemical_system.x_axis_element
            : elements[1];

    const points: BinaryPhasePoint[] = [];
    for (const item of rawPoints) {
      if (!isPlainRecord(item)) continue;
      const common = extractCommonPhasePointFields(item, thresholdEv);
      if (!common) continue;
      const compMap = isPlainRecord(item.composition)
        ? item.composition
        : isPlainRecord(item.fractions)
          ? item.fractions
          : null;
      const composition =
        toFiniteNumber(item.x_axis_atomic_fraction) ??
        toFiniteNumber(item.composition) ??
        (compMap ? toFiniteNumber(compMap[xAxisElement]) : null);
      if (composition === null) continue;

      points.push({
        ...common,
        composition,
      });
    }

    const hullSegments: BinaryHullSegment[] = [];
    if (Array.isArray(plot.segments)) {
      for (const seg of plot.segments) {
        if (!isPlainRecord(seg)) continue;
        const startX = toFiniteNumber(seg.start_x ?? seg.startX);
        const startEnergy = toFiniteNumber(seg.start_energy_per_atom ?? seg.startEnergy);
        const endX = toFiniteNumber(seg.end_x ?? seg.endX);
        const endEnergy = toFiniteNumber(seg.end_energy_per_atom ?? seg.endEnergy);
        if (startX === null || startEnergy === null || endX === null || endEnergy === null) {
          continue;
        }
        const startPointId =
          typeof seg.start_point_id === 'string'
            ? seg.start_point_id
            : typeof seg.startPointId === 'string'
              ? seg.startPointId
              : '';
        const endPointId =
          typeof seg.end_point_id === 'string'
            ? seg.end_point_id
            : typeof seg.endPointId === 'string'
              ? seg.endPointId
              : '';
        if (startX <= endX) {
          hullSegments.push({
            startPointId,
            startX,
            startEnergy,
            endPointId,
            endX,
            endEnergy,
          });
        } else {
          hullSegments.push({
            startPointId: endPointId,
            startX: endX,
            startEnergy: endEnergy,
            endPointId: startPointId,
            endX: startX,
            endEnergy: startEnergy,
          });
        }
      }
      // Always sort segments by startX to normalize PredictionHullPlotView's unsorted segments
      hullSegments.sort((a, b) => a.startX - b.startX);
    }

    const binary: BinaryPhaseDiagramData = {
      dimension: 2,
      elements: [elements[0], elements[1]],
      xAxisElement,
      points,
      hullSegments: hullSegments.length > 0 ? hullSegments : undefined,
      metastableThresholdMev,
      energyUnit,
    };
    return binary;
  }

  const points: MulticomponentPhasePoint[] = [];
  for (const item of rawPoints) {
    if (!isPlainRecord(item)) continue;
    const common = extractCommonPhasePointFields(item, thresholdEv);
    if (!common) continue;

    points.push({
      ...common,
      fractions: extractFractions(item, elements),
    });
  }

  if (dimension === 3) {
    const ternary: TernaryPhaseDiagramData = {
      dimension: 3,
      elements: [elements[0], elements[1], elements[2]],
      points,
      hullFacets: extractFacets(plot.facets ?? plot.hullFacets),
      metastableThresholdMev,
      energyUnit,
    };
    return ternary;
  }

  const hullCells = extractFacets(plot.cells ?? plot.hullCells ?? plot.facets);
  const boundaryFacets = extractFacets(plot.boundary_facets ?? plot.boundaryFacets);
  const quaternary: QuaternaryPhaseDiagramData = {
    dimension: 4,
    elements: [elements[0], elements[1], elements[2], elements[3]],
    points,
    hullCells,
    boundaryFacets: boundaryFacets.length > 0 ? boundaryFacets : undefined,
    metastableThresholdMev,
    energyUnit,
  };
  return quaternary;
}
