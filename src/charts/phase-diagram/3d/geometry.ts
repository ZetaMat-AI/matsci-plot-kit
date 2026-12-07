import * as THREE from 'three';
import type { MulticomponentPhasePoint, PhaseHullFacet } from '../../../schemas/phaseDiagram';
import type { NumericRange } from '../../../sync/EnergyRangeSyncProvider';

export const TERNARY_PRISM_BASE_Y = -1.1;
export const TERNARY_PRISM_HEIGHT = 2.45;

export const TERNARY_BASE_CORNERS: readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
] = [
  [-1.45, TERNARY_PRISM_BASE_Y, -0.88],
  [1.45, TERNARY_PRISM_BASE_Y, -0.88],
  [0, TERNARY_PRISM_BASE_Y, 1.58],
];

const TETRA_SCALE = 1.92;
export const TETRAHEDRON_CORNERS: readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
] = [
  [0, 0, 1 * TETRA_SCALE],
  [0.942809 * TETRA_SCALE, 0, (-1 / 3) * TETRA_SCALE],
  [-0.471405 * TETRA_SCALE, 0.816497 * TETRA_SCALE, (-1 / 3) * TETRA_SCALE],
  [-0.471405 * TETRA_SCALE, -0.816497 * TETRA_SCALE, (-1 / 3) * TETRA_SCALE],
];

export function projectTernaryPointInto(
  fractions: readonly number[],
  formationEnergy: number,
  energyRange: NumericRange,
  target: THREE.Vector3,
): THREE.Vector3 {
  const f0 = fractions[0] ?? 0;
  const f1 = fractions[1] ?? 0;
  const f2 = fractions[2] ?? 0;
  const c0 = TERNARY_BASE_CORNERS[0];
  const c1 = TERNARY_BASE_CORNERS[1];
  const c2 = TERNARY_BASE_CORNERS[2];

  const x = f0 * c0[0] + f1 * c1[0] + f2 * c2[0];
  const z = f0 * c0[2] + f1 * c1[2] + f2 * c2[2];
  const minE = energyRange[0];
  const maxE = energyRange[1];
  const span = Math.max(maxE - minE, 0.05);
  const normY = Math.max(-0.04, Math.min(1.06, (formationEnergy - minE) / span));
  const y = TERNARY_PRISM_BASE_Y + normY * TERNARY_PRISM_HEIGHT;
  return target.set(x, y, z);
}

export function projectQuaternaryPointInto(
  fractions: readonly number[],
  target: THREE.Vector3,
): THREE.Vector3 {
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 0; i < 4; i += 1) {
    const f = fractions[i] ?? 0;
    const c = TETRAHEDRON_CORNERS[i];
    x += f * c[0];
    y += f * c[1];
    z += f * c[2];
  }
  return target.set(x, y, z);
}

export interface HullMeshBuffers {
  trianglePositions: Float32Array;
  edgePositions: Float32Array;
  triangleCount: number;
  edgeCount: number;
}

/**
 * Builds deduplicated triangle & edge position buffers for a 3D Ternary convex hull.
 */
export function buildTernaryHullBuffers(
  positionsById: ReadonlyMap<string, THREE.Vector3>,
  facets: readonly PhaseHullFacet[],
): HullMeshBuffers {
  const triCoords: number[] = [];
  const edgeCoords: number[] = [];
  const seenEdges = new Set<string>();

  for (const facet of facets) {
    if (facet.pointIds.length < 3) continue;
    const [id0, id1, id2] = facet.pointIds;
    const p0 = positionsById.get(id0);
    const p1 = positionsById.get(id1);
    const p2 = positionsById.get(id2);
    if (!p0 || !p1 || !p2) continue;

    triCoords.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);

    const pairs: Array<[string, THREE.Vector3, string, THREE.Vector3]> = [
      [id0, p0, id1, p1],
      [id1, p1, id2, p2],
      [id2, p2, id0, p0],
    ];
    for (const [aId, aPos, bId, bPos] of pairs) {
      const key = aId < bId ? `${aId}|${bId}` : `${bId}|${aId}`;
      if (seenEdges.has(key)) continue;
      seenEdges.add(key);
      edgeCoords.push(aPos.x, aPos.y, aPos.z, bPos.x, bPos.y, bPos.z);
    }
  }

  return {
    trianglePositions: new Float32Array(triCoords),
    edgePositions: new Float32Array(edgeCoords),
    triangleCount: triCoords.length / 9,
    edgeCount: edgeCoords.length / 6,
  };
}

/**
 * Builds deduplicated triangle & edge buffers for a 3D Quaternary tetrahedral phase diagram.
 * Automatically deduplicates shared interior triangles across adjacent tetrahedral cells.
 */
export function buildQuaternaryHullBuffers(
  positionsById: ReadonlyMap<string, THREE.Vector3>,
  cells: readonly PhaseHullFacet[],
  boundaryFacets?: readonly PhaseHullFacet[],
): HullMeshBuffers {
  const triCoords: number[] = [];
  const edgeCoords: number[] = [];
  const seenTriangles = new Set<string>();
  const seenEdges = new Set<string>();

  const pushTriangle = (id0: string, id1: string, id2: string) => {
    const p0 = positionsById.get(id0);
    const p1 = positionsById.get(id1);
    const p2 = positionsById.get(id2);
    if (!p0 || !p1 || !p2) return;

    const triKey = [id0, id1, id2].sort().join('|');
    if (!seenTriangles.has(triKey)) {
      seenTriangles.add(triKey);
      triCoords.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    }

    const pairs: Array<[string, THREE.Vector3, string, THREE.Vector3]> = [
      [id0, p0, id1, p1],
      [id1, p1, id2, p2],
      [id2, p2, id0, p0],
    ];
    for (const [aId, aPos, bId, bPos] of pairs) {
      const key = aId < bId ? `${aId}|${bId}` : `${bId}|${aId}`;
      if (seenEdges.has(key)) continue;
      seenEdges.add(key);
      edgeCoords.push(aPos.x, aPos.y, aPos.z, bPos.x, bPos.y, bPos.z);
    }
  };

  if (boundaryFacets && boundaryFacets.length > 0) {
    for (const facet of boundaryFacets) {
      if (facet.pointIds.length >= 3) {
        pushTriangle(facet.pointIds[0], facet.pointIds[1], facet.pointIds[2]);
      }
    }
  }

  for (const cell of cells) {
    if (cell.pointIds.length < 4) continue;
    const [a, b, c, d] = cell.pointIds;
    pushTriangle(a, b, c);
    pushTriangle(a, b, d);
    pushTriangle(a, c, d);
    pushTriangle(b, c, d);
  }

  return {
    trianglePositions: new Float32Array(triCoords),
    edgePositions: new Float32Array(edgeCoords),
    triangleCount: triCoords.length / 9,
    edgeCount: edgeCoords.length / 6,
  };
}

export function computeTernaryEnergyRange(
  points: readonly MulticomponentPhasePoint[],
): NumericRange {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const pt of points) {
    if (Number.isFinite(pt.formationEnergy)) {
      if (pt.formationEnergy < min) min = pt.formationEnergy;
      if (pt.formationEnergy > max) max = pt.formationEnergy;
    }
  }
  if (min > max) return [-1.5, 0];
  const upper = Math.max(max, 0);
  const lower = Math.min(min, upper - 0.1);
  return [Number(lower.toFixed(3)), Number(upper.toFixed(3))];
}

export function computeNiceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) return [0];
  const step = (max - min) / Math.max(count - 1, 1);
  return Array.from({ length: count }, (_, i) => Number((min + i * step).toFixed(2)));
}

export function computeAdaptivePointPixelSize(pointCount: number): number {
  const densityScale = Math.sqrt(180 / Math.max(pointCount, 180));
  return Number(Math.max(3.5, Math.min(5.6, 5.6 * densityScale)).toFixed(2));
}
