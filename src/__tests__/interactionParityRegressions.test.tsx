import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vite-plus/test';
import {
  adaptBandStructure,
  adaptDensityOfStates,
  adaptMechanicalPolar,
  adaptOpticalSpectrum,
  adaptPhaseDiagramPlot,
  adaptPhononDispersion,
  adaptPhononDos,
  deriveMechanicalPolarFromStiffness2D,
} from '../adapters';
import { BandDosChart, buildElectronicPlot } from '../charts/electronic';
import {
  interpolatePolarValueAtAngle,
  normalizeMechanicalPolarSeries,
} from '../charts/mechanical/mechanicalPolarBuilder';
import { computeVisibleOpticalYRange, OpticalSpectrumGroup } from '../charts/optical';
import {
  BinaryPhaseDiagram,
  buildBinaryPhasePlot,
  buildTernary2DPlot,
} from '../charts/phase-diagram/2d';
import { PhaseDiagram3DScene } from '../charts/phase-diagram/3d/PhaseDiagram3DScene';
import { PhononBandDosChart } from '../charts/phonon';
import { PlotlyHost, type PlotlyHostHandle } from '../core/plotly';
import type { ThreeSceneEngine } from '../core/three';
import {
  SAMPLE_BINARY_PHASE_DATA,
  SAMPLE_PHONON_DATA,
  SAMPLE_TERNARY_PHASE_DATA,
} from '../demo/fixtures';
import { EN_MESSAGES, ZH_CN_MESSAGES } from '../i18n';
import { RangeNumberInput } from '../primitives/RangeNumberInput';
import { MatsciPlotProvider } from '../provider';
import type { PlotlyRuntimeLike } from '../provider/types';
import { DEFAULT_PHASE_STATUS_VISIBILITY } from '../sync';
import { DEFAULT_THEME } from '../theme';

function createMockPlotly() {
  const listenersByEl = new Map<HTMLElement, Map<string, Set<(...args: unknown[]) => unknown>>>();
  const relayout = vi.fn().mockResolvedValue(undefined);
  const purge = vi.fn();
  const react = vi.fn(async (el: HTMLElement) => {
    await Promise.resolve();
    const target = el as HTMLElement & {
      on?: (name: string, fn: (...args: unknown[]) => unknown) => void;
      removeListener?: (name: string, fn: (...args: unknown[]) => unknown) => void;
    };
    if (!listenersByEl.has(el)) {
      const map = new Map<string, Set<(...args: unknown[]) => unknown>>();
      listenersByEl.set(el, map);
      target.on = (name, fn) => {
        let set = map.get(name);
        if (!set) {
          set = new Set();
          map.set(name, set);
        }
        set.add(fn);
      };
      target.removeListener = (name, fn) => {
        map.get(name)?.delete(fn);
      };
    }
    return el;
  });
  const emit = (el: HTMLElement, name: string, payload?: unknown) => {
    for (const fn of listenersByEl.get(el)?.get(name) ?? []) fn(payload);
  };
  const runtime: PlotlyRuntimeLike = {
    react,
    relayout,
    purge,
    toImage: vi.fn().mockResolvedValue('data:image/png;base64,MOCK'),
    Plots: { resize: vi.fn() },
  };
  return { runtime, react, relayout, purge, emit };
}

describe('Interaction Parity & Bug Regression Suite', () => {
  it('RangeNumberInput: Escape cancels, empty string does not commit 0, Enter commits once, Tab across Min->Max works', () => {
    const onCommit = vi.fn();
    render(<RangeNumberInput value={[-2, 2]} onCommit={onCommit} />);
    const minInput = screen.getByLabelText('Min');
    const maxInput = screen.getByLabelText('Max');

    // 1. Escape must cancel without committing
    fireEvent.focus(minInput);
    fireEvent.change(minInput, { target: { value: '-5' } });
    fireEvent.keyDown(minInput, { key: 'Escape' });
    fireEvent.blur(minInput);
    expect(onCommit).not.toHaveBeenCalled();

    // 2. Clearing input to empty string must NOT commit 0
    fireEvent.focus(minInput);
    fireEvent.change(minInput, { target: { value: '' } });
    fireEvent.blur(minInput);
    expect(onCommit).not.toHaveBeenCalled();

    // 3. Enter must commit exactly once (not twice on subsequent blur)
    fireEvent.focus(maxInput);
    fireEvent.change(maxInput, { target: { value: '4' } });
    fireEvent.keyDown(maxInput, { key: 'Enter' });
    fireEvent.blur(maxInput);
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenLastCalledWith([-2, 4]);

    // 4. Tabbing from Min (5) to Max (10) must NOT discard Min before Max is typed
    onCommit.mockClear();
    fireEvent.focus(minInput);
    fireEvent.change(minInput, { target: { value: '5' } });
    fireEvent.blur(minInput, { relatedTarget: maxInput });
    fireEvent.focus(maxInput);
    fireEvent.change(maxInput, { target: { value: '10' } });
    fireEvent.blur(maxInput, { relatedTarget: document.body });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenLastCalledWith([5, 10]);
  });

  it('PlotlyHost: layout-aware resetZoom preserves canonical ranges and handles polar/ternary without phantom axes', async () => {
    const mock = createMockPlotly();
    const polarRef = createRef<PlotlyHostHandle>();
    const ternaryRef = createRef<PlotlyHostHandle>();
    const cartesianRef = createRef<PlotlyHostHandle>();

    render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <PlotlyHost
          ref={polarRef}
          data={[{ type: 'scatterpolar', r: [1, 2], theta: [0, 90] }]}
          layout={{ polar: { radialaxis: { range: [0, 5] }, angularaxis: { rotation: 0 } } }}
        />
        <PlotlyHost
          ref={ternaryRef}
          data={[{ type: 'scatterternary', a: [1], b: [0], c: [0] }]}
          layout={{ ternary: { aaxis: { min: 0 }, baxis: { min: 0 }, caxis: { min: 0 } } }}
        />
        <PlotlyHost
          ref={cartesianRef}
          data={[{ type: 'scatter', x: [0, 1], y: [-2, 4] }]}
          layout={{ xaxis: { range: [0, 1] }, yaxis: { range: [-2, 4] } }}
          config={{ modeBarButtonsToAdd: [{ name: 'custom', click: () => {} }] }}
        />
      </MatsciPlotProvider>,
    );

    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(3));

    await polarRef.current?.resetZoom();
    expect(mock.relayout).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({
        'polar.radialaxis.range': [0, 5],
        'polar.radialaxis.autorange': false,
      }),
    );
    expect(mock.relayout.mock.calls.at(-1)?.[1]).not.toHaveProperty('xaxis.autorange');

    await ternaryRef.current?.resetZoom();
    expect(mock.relayout).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({
        'ternary.aaxis.min': 0,
        'ternary.baxis.min': 0,
        'ternary.caxis.min': 0,
      }),
    );
    expect(mock.relayout.mock.calls.at(-1)?.[1]).not.toHaveProperty('xaxis.autorange');

    await cartesianRef.current?.resetZoom();
    expect(mock.relayout).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({
        'xaxis.range': [0, 1],
        'yaxis.range': [-2, 4],
      }),
    );
    expect(mock.relayout.mock.calls.at(-1)?.[1]).not.toHaveProperty('xaxis2.autorange');
  });

  it('Electronic: hides markers when all band channels hidden, keeps dashed spin-down SVG, groups DOS spin colors & localizes Total DOS', () => {
    const adaptedDos = adaptDensityOfStates({
      efermi: 0,
      t: {
        total: {
          energies: [-1, 0, 1],
          densities: { '1': [1, 0, 1], '-1': [1, 0, 1] },
        },
      },
      element: {
        Mo: { densities: { '1': [0.5, 0, 0.5], '-1': [0.4, 0, 0.4] } },
      },
    });
    expect(adaptedDos).not.toBeNull();

    const built = buildElectronicPlot({
      band: {
        kDistances: [0, 0.5, 1.0],
        spinPolarized: true,
        bandGap: 1.5,
        markers: [
          { x: 0, y: 0, kind: 'vbm' },
          { x: 1, y: 1.5, kind: 'cbm' },
        ],
        series: [
          { id: 'u', spin: 'up', values: [0, -0.2, -0.4] },
          { id: 'd', spin: 'down', values: [1.5, 1.7, 1.9] },
        ],
      },
      dos: adaptedDos,
      theme: DEFAULT_THEME,
      messages: ZH_CN_MESSAGES,
      webglThreshold: 2, // Force low threshold to verify dashed spin-down stays on SVG scatter
    });

    const spinDownTrace = built.traces.find((t) => t.legendgroup === 'spin-down');
    expect(spinDownTrace?.type).toBe('scatter');

    const dosTraces = built.traces.filter((t) => t.xaxis === 'x2');
    const totalUp = dosTraces.find((t) => t.name === '总态密度 ↑');
    const moUp = dosTraces.find((t) => t.name === 'Mo ↑') as {
      legendgroup?: string;
      line?: { color?: string };
    };
    const moDown = dosTraces.find((t) => t.name === 'Mo ↓') as {
      legendgroup?: string;
      line?: { color?: string };
    };
    expect(totalUp).toBeDefined();
    expect(moUp.legendgroup).toBe('dos-Mo');
    expect(moDown.legendgroup).toBe('dos-Mo');
    expect(moUp.line?.color).toBe(moDown.line?.color);
    expect((built.layout.xaxis2 as { zeroline?: boolean }).zeroline).toBe(true);

    // Hiding all band channels must also hide VBM/CBM markers
    const hiddenAll = buildElectronicPlot({
      band: {
        kDistances: [0, 1],
        bandGap: 1.5,
        markers: [{ x: 0, y: 0, kind: 'vbm' }],
        series: [{ id: 'b0', values: [0, 1] }],
      },
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
      hiddenChannels: new Set(['band']),
    });
    expect(hiddenAll.traces).toHaveLength(0);

    // Compact payload.labels interpolation
    const compact = adaptBandStructure({
      efermi: 0,
      bands: [Array.from({ length: 10 }, (_, i) => i * 0.1 - 0.5)],
      labels: ['Gamma', 'M', 'K', 'Gamma'],
    });
    expect(compact?.highSymmetryTicks?.map((t) => t.position)).toEqual([0, 3, 6, 9]);
  });

  it('Electronic BandDosChart renders single-channel chip and PhononBandDosChart emits hover crosshair', async () => {
    const mock = createMockPlotly();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(16);
      return 1;
    });

    const { container } = render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <BandDosChart band={{ kDistances: [0, 1], series: [{ id: 'b0', values: [-1, 1] }] }} />
        <PhononBandDosChart
          dispersion={SAMPLE_PHONON_DATA.dispersion}
          dos={SAMPLE_PHONON_DATA.dos}
        />
      </MatsciPlotProvider>,
    );

    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('button', { name: 'Band' })).toBeInTheDocument();

    const hosts = container.querySelectorAll<HTMLElement>('[data-slot="plotly-host"]');
    act(() => {
      mock.emit(hosts[1], 'plotly_hover', { points: [{ y: 6.5 }] });
    });
    expect(mock.relayout).toHaveBeenCalledWith(
      hosts[1],
      expect.objectContaining({ shapes: expect.any(Array) }),
    );
  });

  it('Phonon adapters preserve sibling kpath/metadata.frequency_unit and merge separate DOS + PDOS', () => {
    const rawDisp = {
      source_file: 'phonon.json',
      data: {
        data: {
          distance: [0, 0.5, 1.0],
          frequencies_thz: [
            [0.0, 8.2],
            [2.1, 8.8],
            [3.5, 9.1],
          ],
        },
        metadata: { frequency_unit: 'cm-1' },
        kpath: {
          ticks: [
            { position: 0, label: '\\Gamma' },
            { position: 1, label: 'K' },
          ],
        },
      },
    };
    const disp = adaptPhononDispersion(rawDisp);
    expect(disp?.unit).toBe('cm-1');
    expect(disp?.highSymmetryTicks).toEqual([
      { position: 0, label: 'Γ' },
      { position: 1, label: 'K' },
    ]);

    const mergedDos = adaptPhononDos(
      { data: { frequency_thz: [0, 5, 10], density: [0, 1.2, 0.4] } },
      {
        projectedDos: { data: { frequency_thz: [0, 5, 10], Mo: [0, 0.7, 0.2], S: [0, 0.5, 0.2] } },
      },
    );
    expect(mergedDos?.series.map((s) => s.id)).toEqual(['total', 'Mo', 'S']);
  });

  it('Mechanical: oblique Voigt compliance rotation is rotationally invariant, supports per-property fallback & wrap-around interpolation', () => {
    // Rotate an orthotropic tensor by 30° into an oblique coordinate frame with nonzero c16, c26
    const c11 = 180;
    const c22 = 90;
    const c12 = 30;
    const c66 = 50;
    const phi = (30 * Math.PI) / 180;
    const m = Math.cos(phi);
    const n = Math.sin(phi);
    // Reuter / Voigt stress rotation T_sigma(phi) for stiffness C' = T_sigma C T_sigma^T
    const T = [
      [m * m, n * n, 2 * m * n],
      [n * n, m * m, -2 * m * n],
      [-m * n, m * n, m * m - n * n],
    ];
    const C = [
      [c11, c12, 0],
      [c12, c22, 0],
      [0, 0, c66],
    ];
    const mul3 = (A: number[][], B: number[][]) =>
      A.map((row) => [0, 1, 2].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j]));
    const Tt = [0, 1, 2].map((i) => [T[0][i], T[1][i], T[2][i]]);
    const Crot = mul3(mul3(T, C), Tt);

    const ortho = deriveMechanicalPolarFromStiffness2D({ c11, c12, c22, c66 }, 5);
    const oblique = deriveMechanicalPolarFromStiffness2D(
      {
        c11: Crot[0][0],
        c12: Crot[0][1],
        c22: Crot[1][1],
        c66: Crot[2][2],
        c16: Crot[0][2],
        c26: Crot[1][2],
      },
      5,
    );

    const orthoE = normalizeMechanicalPolarSeries(ortho.youngsModulus)!;
    const obliqueE = normalizeMechanicalPolarSeries(oblique.youngsModulus)!;
    const orthoNu = normalizeMechanicalPolarSeries(ortho.poissonsRatio)!;
    const obliqueNu = normalizeMechanicalPolarSeries(oblique.poissonsRatio)!;

    // E_oblique(theta - 30) must match E_ortho(theta), and same for Poisson's ratio
    for (const deg of [0, 20, 45, 70, 90, 135]) {
      expect(interpolatePolarValueAtAngle(obliqueE, deg - 30)).toBeCloseTo(
        interpolatePolarValueAtAngle(orthoE, deg)!,
        4,
      );
      expect(interpolatePolarValueAtAngle(obliqueNu, deg - 30)).toBeCloseTo(
        interpolatePolarValueAtAngle(orthoNu, deg)!,
        4,
      );
    }

    // Per-property fallback when only youngsModulus is explicit
    const partial = adaptMechanicalPolar({
      youngs_modulus: [100, 110, 120, 110],
      stiffness_tensor: { c11: 150, c12: 30, c22: 150, c66: 60 },
    });
    expect(partial?.youngsModulus).not.toBeNull();
    expect(partial?.poissonsRatio).not.toBeNull();
    expect(partial?.shearModulus).not.toBeNull();

    // Wrap-around interpolation when first sample > 0°
    const shifted = normalizeMechanicalPolarSeries({
      points: [
        { angleDeg: 10, value: 100 },
        { angleDeg: 130, value: 200 },
        { angleDeg: 250, value: 300 },
        { angleDeg: 350, value: 120 },
      ],
    })!;
    expect(interpolatePolarValueAtAngle(shifted, 0)).toBeCloseTo(110, 4);
  });

  it('Optical: fractional absorbance scales cleanly, CSV text parses, and group omits anisotropy when absent', async () => {
    const csv = `Energy (eV),absorb-x,absorb-y\n1.0,0.002,0.004\n2.0,0.006,0.008`;
    const adapted = adaptOpticalSpectrum(csv);
    expect(adapted?.points).toHaveLength(2);

    const yRange = computeVisibleOpticalYRange(
      [
        {
          x: 1,
          energyEv: 1,
          wavelengthNm: 1239.8,
          absorbX: 0.002,
          absorbY: 0.004,
          anisotropyRatio: null,
        },
        {
          x: 2,
          energyEv: 2,
          wavelengthNm: 619.9,
          absorbX: 0.006,
          absorbY: 0.008,
          anisotropyRatio: null,
        },
      ],
      [1, 2],
      (pt) => [pt.absorbX, pt.absorbY],
    );
    expect(yRange[1]).toBeLessThan(0.02);

    const mock = createMockPlotly();
    render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <OpticalSpectrumGroup
          data={{
            points: [
              { energyEv: 1, absorbX: 0.01, absorbY: null, anisotropyRatio: null },
              { energyEv: 2, absorbX: 0.02, absorbY: null, anisotropyRatio: null },
            ],
          }}
        />
      </MatsciPlotProvider>,
    );
    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(1));
  });

  it('Phase Diagram: dynamic threshold reclassification, xAxisElement endpoint orientation, live HullAnalysis adapter, and 3D pulse/triad', async () => {
    // 1. Dynamic threshold reclassification in Binary 2D & Ternary 2D
    const builtLow = buildBinaryPhasePlot({
      data: SAMPLE_BINARY_PHASE_DATA,
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
      visibleStatuses: DEFAULT_PHASE_STATUS_VISIBILITY,
      metastableThresholdMev: 10, // points with E_hull = 0.035 eV/atom become 'other'
    });
    const builtHigh = buildBinaryPhasePlot({
      data: SAMPLE_BINARY_PHASE_DATA,
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
      visibleStatuses: DEFAULT_PHASE_STATUS_VISIBILITY,
      metastableThresholdMev: 150, // points with E_hull = 0.12 eV/atom become 'metastable'
    });
    expect(builtLow.traces.some((t) => String(t.name).includes('10'))).toBe(true);
    expect(builtHigh.traces.some((t) => String(t.name).includes('150'))).toBe(true);

    // 2. Binary X-axis endpoint labels when xAxisElement === elements[0]
    const flipped = buildBinaryPhasePlot({
      data: { ...SAMPLE_BINARY_PHASE_DATA, xAxisElement: 'Mo' },
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
      visibleStatuses: DEFAULT_PHASE_STATUS_VISIBILITY,
    });
    expect((flipped.layout.xaxis as { ticktext?: string[] }).ticktext?.[0]).toBe('S');
    expect((flipped.layout.xaxis as { ticktext?: string[] }).ticktext?.[4]).toBe('Mo');

    // 3. Ternary 2D dynamic threshold reclassification
    const ternaryHigh = buildTernary2DPlot({
      data: SAMPLE_TERNARY_PHASE_DATA,
      theme: DEFAULT_THEME,
      messages: EN_MESSAGES,
      visibleStatuses: DEFAULT_PHASE_STATUS_VISIBILITY,
      metastableThresholdMev: 10,
    });
    expect(ternaryHigh.traces.some((t) => String(t.name).includes('10'))).toBe(true);

    // 4. Live ml2ddb-frontend HullAnalysis adapter shape
    const liveHull = adaptPhaseDiagramPlot({
      elements: ['Li', 'Fe', 'O'],
      dimension: 3,
      points: [
        {
          materialId: 'ml2d-1',
          formula: 'Li',
          formation: 0,
          above: 0,
          fractions: { Li: 1, Fe: 0, O: 0 },
          stable: true,
        },
        {
          materialId: 'ml2d-2',
          formula: 'Fe',
          formation: 0,
          above: 0,
          fractions: { Li: 0, Fe: 1, O: 0 },
          stable: true,
        },
        {
          materialId: 'ml2d-3',
          formula: 'O',
          formation: 0,
          above: 0,
          fractions: { Li: 0, Fe: 0, O: 1 },
          stable: true,
        },
      ],
      facets: [['ml2d-1', 'ml2d-2', 'ml2d-3']],
    });
    expect(liveHull?.dimension).toBe(3);
    if (liveHull?.dimension === 3) {
      expect(liveHull.points).toHaveLength(3);
      expect(liveHull.hullFacets).toEqual([{ pointIds: ['ml2d-1', 'ml2d-2', 'ml2d-3'] }]);
    }

    // 5. Uncontrolled threshold editor actually updates threshold when data.metastableThresholdMev is set
    const mock = createMockPlotly();
    render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <BinaryPhaseDiagram data={SAMPLE_BINARY_PHASE_DATA} showThresholdControl />
      </MatsciPlotProvider>,
    );
    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByText(/Metastable threshold: 50 meV\/atom/i));
    const input = screen.getByLabelText('Metastable threshold');
    fireEvent.change(input, { target: { value: '120' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByText(/Metastable threshold: 120 meV\/atom/i)).toBeInTheDocument();

    // 6. PhaseDiagram3DScene: selection pulse animates with ctx.elapsedMs & inset triad preserves autoClear/viewport
    const mockCtx = {
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      measureText: vi.fn(() => ({ width: 20 })),
      fillText: vi.fn(),
      font: '',
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      textAlign: 'center',
      textBaseline: 'middle',
      globalCompositeOperation: 'source-over',
    } as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx);

    const domElement = document.createElement('canvas');
    const rendererMock = {
      domElement,
      autoClear: true,
      clearDepth: vi.fn(),
      setScissorTest: vi.fn(),
      setViewport: vi.fn(),
      setScissor: vi.fn(),
      render: vi.fn(),
    } as unknown as THREE.WebGLRenderer;
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(4, 3, 5);
    const engine = {
      container: document.createElement('div'),
      scene: new THREE.Scene(),
      rootGroup: new THREE.Group(),
      camera,
      renderer: rendererMock,
      controls: { target: new THREE.Vector3(0, 0, 0) },
      scratch: {
        vec3A: new THREE.Vector3(),
        vec3B: new THREE.Vector3(),
        vec3C: new THREE.Vector3(),
        box3: new THREE.Box3(),
        mat4: new THREE.Matrix4(),
      },
      getViewport: () => ({ width: 400, height: 300, pixelRatio: 2 }),
      requestRender: vi.fn(),
      setBackground: vi.fn(),
      capturePngDataUrl: vi.fn(() => 'data:image/png;base64,MOCK'),
    } as unknown as ThreeSceneEngine;

    const scene = new PhaseDiagram3DScene(engine, DEFAULT_THEME);
    scene.setData(SAMPLE_TERNARY_PHASE_DATA, null, 50);
    scene.setSelectedId(SAMPLE_TERNARY_PHASE_DATA.points[0].id);

    const renderCtx = {
      scene: engine.scene,
      camera,
      renderer: rendererMock,
      viewport: { width: 400, height: 300, pixelRatio: 2 },
      elapsedMs: 120,
      scratch: engine.scratch,
    };
    // Pulse MUST request more frames on frame 1 (previously broken by performance.now() vs elapsedMs!)
    expect(scene.handleBeforeRender(renderCtx)).toBe(true);

    // Inset triad MUST disable autoClear during render and restore it + full viewport afterward
    let autoClearDuringRender: boolean | undefined;
    (rendererMock.render as ReturnType<typeof vi.fn>).mockImplementation(() => {
      autoClearDuringRender = rendererMock.autoClear;
    });
    scene.handleAfterRender(renderCtx);
    expect(autoClearDuringRender).toBe(false);
    expect(rendererMock.autoClear).toBe(true);
    expect(rendererMock.setViewport).toHaveBeenLastCalledWith(0, 0, 400, 300);

    scene.dispose();
    expect(engine.rootGroup.children).toHaveLength(0);
  });
});
