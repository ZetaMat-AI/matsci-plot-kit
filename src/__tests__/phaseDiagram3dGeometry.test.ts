import * as THREE from 'three';
import { describe, expect, it } from 'vite-plus/test';
import {
  buildQuaternaryHullBuffers,
  buildTernaryHullBuffers,
  computeTernaryEnergyRange,
  projectQuaternaryPointInto,
  projectTernaryPointInto,
  TERNARY_PRISM_BASE_Y,
  TERNARY_PRISM_HEIGHT,
} from '../charts/phase-diagram/3d/geometry';
import { SAMPLE_QUATERNARY_PHASE_DATA, SAMPLE_TERNARY_PHASE_DATA } from '../demo/fixtures';

describe('3D Phase Diagram Geometry & Deduplication', () => {
  it('honors both minEnergy AND maxEnergy bounds in Ternary 3D projection', () => {
    const vMin = projectTernaryPointInto(
      [1 / 3, 1 / 3, 1 / 3],
      -2.0,
      [-2.0, 0.5],
      new THREE.Vector3(),
    );
    const vMax = projectTernaryPointInto(
      [1 / 3, 1 / 3, 1 / 3],
      0.5,
      [-2.0, 0.5],
      new THREE.Vector3(),
    );
    expect(vMin.y).toBeCloseTo(TERNARY_PRISM_BASE_Y, 5);
    expect(vMax.y).toBeCloseTo(TERNARY_PRISM_BASE_Y + TERNARY_PRISM_HEIGHT, 5);
  });

  it('deduplicates shared edges in Ternary 3D hull buffers', () => {
    const range = computeTernaryEnergyRange(SAMPLE_TERNARY_PHASE_DATA.points);
    const map = new Map<string, THREE.Vector3>();
    for (const pt of SAMPLE_TERNARY_PHASE_DATA.points) {
      map.set(
        pt.id,
        projectTernaryPointInto(pt.fractions, pt.formationEnergy, range, new THREE.Vector3()),
      );
    }
    const buffers = buildTernaryHullBuffers(map, SAMPLE_TERNARY_PHASE_DATA.hullFacets);
    // 3 triangles sharing 3 interior radial edges + 3 outer edges = 6 unique edges (not 9!)
    expect(buffers.triangleCount).toBe(3);
    expect(buffers.edgeCount).toBe(6);
  });

  it('deduplicates shared interior triangles and edges across Quaternary 3D tetrahedral cells', () => {
    const map = new Map<string, THREE.Vector3>();
    for (const pt of SAMPLE_QUATERNARY_PHASE_DATA.points) {
      map.set(pt.id, projectQuaternaryPointInto(pt.fractions, new THREE.Vector3()));
    }
    const buffers = buildQuaternaryHullBuffers(
      map,
      SAMPLE_QUATERNARY_PHASE_DATA.hullCells,
      SAMPLE_QUATERNARY_PHASE_DATA.boundaryFacets,
    );
    // 4 cells sharing center vertex: 4 outer faces + 6 interior faces = 10 unique triangles (not 16 + 4 = 20!)
    // and 4 vertices + 1 center = K_5 complete graph = 10 unique edges!
    expect(buffers.triangleCount).toBe(10);
    expect(buffers.edgeCount).toBe(10);
  });
});
