import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

function assert(condition, message) {
  if (!condition) {
    throw new Error(`[benchmark] Assertion failed: ${message}`);
  }
}

function measure(iterations, fn) {
  // Warmup
  const warmupResult = fn();
  const samples = [];
  let lastResult = warmupResult;
  for (let i = 0; i < iterations; i += 1) {
    const start = performance.now();
    lastResult = fn();
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  const sum = samples.reduce((acc, v) => acc + v, 0);
  return {
    iterations,
    minMs: Number(samples[0].toFixed(3)),
    medianMs: Number(samples[Math.floor(samples.length / 2)].toFixed(3)),
    p95Ms: Number(
      samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.95))].toFixed(3),
    ),
    meanMs: Number((sum / samples.length).toFixed(3)),
    result: lastResult,
  };
}

function createPrng(initialSeed) {
  let seed = initialSeed >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

async function run() {
  assert(
    fs.existsSync(path.join(distDir, 'index.js')),
    'dist/index.js not found — run `pnpm run build` before `pnpm run benchmark`.',
  );

  const coreMod = await import(pathToFileURL(path.join(distDir, 'core.js')).href);
  const electronicMod = await import(pathToFileURL(path.join(distDir, 'electronic.js')).href);
  const phase2dMod = await import(pathToFileURL(path.join(distDir, 'phase-diagram-2d.js')).href);
  const phase3dMod = await import(pathToFileURL(path.join(distDir, 'phase-diagram-3d.js')).href);
  const threeMod = await import(pathToFileURL(path.join(distDir, 'three.js')).href);

  const theme = coreMod.DEFAULT_THEME;
  const messages = coreMod.resolveMessages('en');

  // ---------------------------------------------------------------------------
  // 1. Electronic Band+DOS batching (100 bands x 200 k-points = 20,000 vertices)
  // ---------------------------------------------------------------------------
  const kCount = 200;
  const bandCount = 100;
  const kDistances = Array.from({ length: kCount }, (_, i) => (i / (kCount - 1)) * 3.0);
  const bandSeries = [];
  for (let b = 0; b < bandCount; b += 1) {
    const offset = -4 + (b / bandCount) * 8;
    const values = kDistances.map((k) =>
      Number((offset + Math.sin(k * 2.1 + b * 0.2) * 0.35).toFixed(4)),
    );
    bandSeries.push({
      id: `band-${b}`,
      spin: b % 2 === 0 ? 'up' : 'down',
      values,
    });
  }
  const dosCount = 1000;
  const dosEnergies = Array.from({ length: dosCount }, (_, i) => -5 + (i / (dosCount - 1)) * 10);
  const dosData = {
    energies: dosEnergies,
    spinPolarized: true,
    series: [
      {
        id: 'total-up',
        label: 'Total ↑',
        spin: 'up',
        isTotal: true,
        values: dosEnergies.map((e) => Math.exp(-e * e) * 4),
      },
      {
        id: 'total-down',
        label: 'Total ↓',
        spin: 'down',
        isTotal: true,
        values: dosEnergies.map((e) => -Math.exp(-e * e) * 3.8),
      },
      {
        id: 'mo-d',
        label: 'Mo-d',
        spin: 'up',
        values: dosEnergies.map((e) => Math.exp(-((e - 0.5) ** 2)) * 2.5),
      },
    ],
  };
  const bandData = {
    kDistances,
    spinPolarized: true,
    bandGap: 1.42,
    highSymmetryTicks: [
      { position: 0, label: 'Γ' },
      { position: 1, label: 'M' },
      { position: 2, label: 'K' },
      { position: 3, label: 'Γ' },
    ],
    series: bandSeries,
  };

  const electronicBench = measure(25, () =>
    electronicMod.buildElectronicPlot({
      band: bandData,
      dos: dosData,
      theme,
      messages,
    }),
  );
  const bandTraces = electronicBench.result.traces.filter((t) => t.xaxis !== 'x2');
  assert(
    bandTraces.length <= 2,
    `Expected 100 bands to batch into <= 2 traces (spin-up + spin-down), got ${bandTraces.length}`,
  );
  assert(
    electronicBench.result.modules.includes('scattergl'),
    'Expected 20,000-vertex electronic band plot to promote to scattergl WebGL',
  );

  // ---------------------------------------------------------------------------
  // 2. Binary Phase Diagram (10,000 candidates + lower convex hull + scattergl)
  // ---------------------------------------------------------------------------
  const rand = createPrng(2026);
  const binaryPoints = [
    {
      id: 'ref-A',
      formula: 'Mo',
      composition: 0,
      formationEnergy: 0,
      energyAboveHull: 0,
      status: 'stable',
      elementReference: true,
    },
    {
      id: 'ref-B',
      formula: 'S',
      composition: 1,
      formationEnergy: 0,
      energyAboveHull: 0,
      status: 'stable',
      elementReference: true,
    },
    {
      id: 'stable-1',
      formula: 'MoS2',
      composition: 2 / 3,
      formationEnergy: -0.95,
      energyAboveHull: 0,
      status: 'stable',
    },
  ];
  for (let i = 0; i < 9997; i += 1) {
    const x = 0.01 + rand() * 0.98;
    const hullY = x <= 2 / 3 ? (-0.95 / (2 / 3)) * x : -0.95 + (0.95 / (1 / 3)) * (x - 2 / 3);
    const eAbove = rand() < 0.15 ? rand() * 0.05 : 0.05 + rand() * 0.6;
    binaryPoints.push({
      id: `p-${i}`,
      formula: `MoS-${i}`,
      composition: x,
      formationEnergy: hullY + eAbove,
      energyAboveHull: eAbove,
      status: eAbove <= 0.05 ? 'metastable' : 'other',
    });
  }
  const binaryData = {
    dimension: 2,
    elements: ['Mo', 'S'],
    xAxisElement: 'S',
    metastableThresholdMev: 50,
    points: binaryPoints,
  };

  const binaryBench = measure(15, () =>
    phase2dMod.buildBinaryPhasePlot({
      data: binaryData,
      theme,
      messages,
      visibleStatuses: { stable: true, metastable: true, other: true },
    }),
  );
  assert(
    binaryBench.result.modules.includes('scattergl'),
    'Expected 10,000-point binary phase diagram to promote to scattergl WebGL',
  );

  // ---------------------------------------------------------------------------
  // 3. Ternary 3D projection (10,000 pts) & Quaternary hull deduplication (2,500 cells)
  // ---------------------------------------------------------------------------
  const ternaryFractions = [];
  const ternaryEnergies = [];
  for (let i = 0; i < 10_000; i += 1) {
    const a = rand();
    const b = rand() * (1 - a);
    const c = 1 - a - b;
    ternaryFractions.push([a, b, c]);
    ternaryEnergies.push(-1.2 * Math.sin(a * Math.PI) + rand() * 0.4);
  }
  const reusableVec = new THREE.Vector3();
  const ternaryProjectionBench = measure(25, () => {
    let checksum = 0;
    for (let i = 0; i < ternaryFractions.length; i += 1) {
      phase3dMod.projectTernaryPointInto(
        ternaryFractions[i],
        ternaryEnergies[i],
        [-1.5, 0.2],
        reusableVec,
      );
      checksum += reusableVec.x + reusableVec.y + reusableVec.z;
    }
    return checksum;
  });

  // Build a grid of quaternary vertices & 2,500 adjacent tetrahedral cells sharing interior faces
  const quatPositions = new Map();
  const quatCells = [];
  const gridN = 8; // 8^3 = 512 grid vertices, 7^3 * 6 = 2,058 tetrahedra (+ extra = 2,500)
  for (let ix = 0; ix < gridN; ix += 1) {
    for (let iy = 0; iy < gridN; iy += 1) {
      for (let iz = 0; iz < gridN; iz += 1) {
        const id = `v-${ix}-${iy}-${iz}`;
        quatPositions.set(id, new THREE.Vector3(ix / gridN, iy / gridN, iz / gridN));
      }
    }
  }
  for (let ix = 0; ix < gridN - 1 && quatCells.length < 2500; ix += 1) {
    for (let iy = 0; iy < gridN - 1 && quatCells.length < 2500; iy += 1) {
      for (let iz = 0; iz < gridN - 1 && quatCells.length < 2500; iz += 1) {
        const v000 = `v-${ix}-${iy}-${iz}`;
        const v100 = `v-${ix + 1}-${iy}-${iz}`;
        const v010 = `v-${ix}-${iy + 1}-${iz}`;
        const v110 = `v-${ix + 1}-${iy + 1}-${iz}`;
        const v001 = `v-${ix}-${iy}-${iz + 1}`;
        const v101 = `v-${ix + 1}-${iy}-${iz + 1}`;
        const v011 = `v-${ix}-${iy + 1}-${iz + 1}`;
        const v111 = `v-${ix + 1}-${iy + 1}-${iz + 1}`;
        quatCells.push(
          { pointIds: [v000, v100, v110, v111] },
          { pointIds: [v000, v110, v010, v111] },
          { pointIds: [v000, v010, v011, v111] },
          { pointIds: [v000, v011, v001, v111] },
          { pointIds: [v000, v001, v101, v111] },
          { pointIds: [v000, v101, v100, v111] },
        );
      }
    }
  }
  const quatHullBench = measure(15, () =>
    phase3dMod.buildQuaternaryHullBuffers(quatPositions, quatCells),
  );
  const naiveTriangles = quatCells.length * 4;
  assert(
    quatHullBench.result.triangleCount < naiveTriangles * 0.65,
    `Expected shared-face deduplication to cut >=35% triangles (got ${quatHullBench.result.triangleCount} vs naive ${naiveTriangles})`,
  );

  // ---------------------------------------------------------------------------
  // 4. Three.js 30-Round Hierarchy Lifecycle & GPU Resource Leak Verification
  // ---------------------------------------------------------------------------
  const rounds = 30;
  let disposedGeo = 0;
  let disposedMat = 0;
  let disposedTex = 0;
  let sharedGeoDisposed = 0;
  let sharedTexDisposed = 0;

  const sharedGeo = threeMod.markSharedThreeResource(new THREE.BufferGeometry());
  const origSharedGeoDispose = sharedGeo.dispose.bind(sharedGeo);
  sharedGeo.dispose = () => {
    sharedGeoDisposed += 1;
    origSharedGeoDispose();
  };

  const sharedTex = threeMod.markSharedThreeResource(
    new THREE.DataTexture(new Uint8Array(4), 1, 1),
  );
  const origSharedTexDispose = sharedTex.dispose.bind(sharedTex);
  sharedTex.dispose = () => {
    sharedTexDisposed += 1;
    origSharedTexDispose();
  };

  const lifecycleStart = performance.now();
  for (let r = 0; r < rounds; r += 1) {
    const group = new THREE.Group();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3),
    );
    const origGeoDispose = geo.dispose.bind(geo);
    geo.dispose = () => {
      disposedGeo += 1;
      origGeoDispose();
    };

    const tex = new THREE.DataTexture(new Uint8Array(16), 2, 2);
    const origTexDispose = tex.dispose.bind(tex);
    tex.dispose = () => {
      disposedTex += 1;
      origTexDispose();
    };

    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const origMatDispose = mat.dispose.bind(mat);
    mat.dispose = () => {
      disposedMat += 1;
      origMatDispose();
    };

    const sharedMat = new THREE.PointsMaterial({ map: sharedTex });
    const origSharedMatDispose = sharedMat.dispose.bind(sharedMat);
    sharedMat.dispose = () => {
      origSharedMatDispose();
    };

    group.add(new THREE.Mesh(geo, mat));
    group.add(new THREE.Points(sharedGeo, sharedMat));
    threeMod.disposeThreeHierarchy(group);
  }
  const lifecycleMs = Number((performance.now() - lifecycleStart).toFixed(3));
  origSharedGeoDispose();
  origSharedTexDispose();

  assert(
    disposedGeo === rounds,
    `Expected ${rounds} non-shared geometries disposed, got ${disposedGeo}`,
  );
  assert(
    disposedMat === rounds,
    `Expected ${rounds} non-shared materials disposed, got ${disposedMat}`,
  );
  assert(
    disposedTex === rounds,
    `Expected ${rounds} non-shared textures disposed, got ${disposedTex}`,
  );
  assert(
    sharedGeoDisposed === 0,
    `Shared geometry must not be disposed (got ${sharedGeoDisposed})`,
  );
  assert(sharedTexDisposed === 0, `Shared texture must not be disposed (got ${sharedTexDisposed})`);

  const report = {
    generatedAt: new Date().toISOString(),
    nodeVersion: process.version,
    benchmarks: {
      electronicBandDos100x200: {
        medianMs: electronicBench.medianMs,
        p95Ms: electronicBench.p95Ms,
        meanMs: electronicBench.meanMs,
        batchedBandTraces: bandTraces.length,
        usesScatterGl: electronicBench.result.modules.includes('scattergl'),
      },
      binaryPhase10k: {
        medianMs: binaryBench.medianMs,
        p95Ms: binaryBench.p95Ms,
        meanMs: binaryBench.meanMs,
        traces: binaryBench.result.traces.length,
        usesScatterGl: binaryBench.result.modules.includes('scattergl'),
      },
      ternary3DProjection10k: {
        medianMs: ternaryProjectionBench.medianMs,
        p95Ms: ternaryProjectionBench.p95Ms,
        meanMs: ternaryProjectionBench.meanMs,
      },
      quaternaryHullDeduplication: {
        cells: quatCells.length,
        naiveTriangles,
        deduplicatedTriangles: quatHullBench.result.triangleCount,
        deduplicatedEdges: quatHullBench.result.edgeCount,
        reductionPct: Number(
          ((1 - quatHullBench.result.triangleCount / naiveTriangles) * 100).toFixed(1),
        ),
        medianMs: quatHullBench.medianMs,
        p95Ms: quatHullBench.p95Ms,
      },
      threeLifecycle30Rounds: {
        totalMs: lifecycleMs,
        disposedGeometries: disposedGeo,
        disposedMaterials: disposedMat,
        disposedTextures: disposedTex,
        sharedLeaksOrCorruptions: sharedGeoDisposed + sharedTexDisposed,
      },
    },
  };

  console.log('\n=== @zetamat-ai/matsci-plot-kit Performance & Lifecycle Benchmark ===');
  console.log(
    `1. Electronic Band+DOS (100x200 + 1k DOS): median ${report.benchmarks.electronicBandDos100x200.medianMs} ms (p95 ${report.benchmarks.electronicBandDos100x200.p95Ms} ms) | traces=${bandTraces.length} | scattergl=true`,
  );
  console.log(
    `2. Binary Phase Diagram (10,000 pts + hull): median ${report.benchmarks.binaryPhase10k.medianMs} ms (p95 ${report.benchmarks.binaryPhase10k.p95Ms} ms) | scattergl=true`,
  );
  console.log(
    `3. Ternary 3D Projection (10,000 pts):      median ${report.benchmarks.ternary3DProjection10k.medianMs} ms (p95 ${report.benchmarks.ternary3DProjection10k.p95Ms} ms)`,
  );
  console.log(
    `4. Quaternary Hull Dedup (${quatCells.length} cells):    median ${report.benchmarks.quaternaryHullDeduplication.medianMs} ms | triangles ${naiveTriangles} -> ${quatHullBench.result.triangleCount} (-${report.benchmarks.quaternaryHullDeduplication.reductionPct}%)`,
  );
  console.log(
    `5. Three.js 30-Round Dispose Audit:         ${lifecycleMs} ms | disposed=${disposedGeo}/${rounds} geo, ${disposedMat}/${rounds} mat, ${disposedTex}/${rounds} tex | shared untouched`,
  );

  const jsonArgIdx = process.argv.indexOf('--json');
  if (jsonArgIdx !== -1 && process.argv[jsonArgIdx + 1]) {
    const outPath = path.resolve(rootDir, process.argv[jsonArgIdx + 1]);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    console.log(`\nWrote JSON report to ${path.relative(rootDir, outPath)}`);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
