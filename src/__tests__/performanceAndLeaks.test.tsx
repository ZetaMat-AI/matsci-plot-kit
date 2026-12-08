import { act, render, waitFor } from '@testing-library/react';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { BandStructureChart, DensityOfStatesChart } from '../charts/electronic';
import { PhaseDiagram3DScene } from '../charts/phase-diagram/3d/PhaseDiagram3DScene';
import { PlotlyHost } from '../core/plotly';
import type { ThreeSceneEngine } from '../core/three';
import { SAMPLE_ELECTRONIC_DATA, SAMPLE_TERNARY_PHASE_DATA } from '../demo/fixtures';
import { MatsciPlotProvider, useMatsciPlot } from '../provider';
import type { MatsciPlotContextValue, PlotlyRuntimeLike } from '../provider/types';
import { clearSchemaWarningCache, okValidation, warnInvalidSchema } from '../schemas/validation';
import { EnergyRangeSyncProvider, PhaseDiagramSyncProvider, usePhaseDiagramSync } from '../sync';
import { usePhaseDiagramStableSync } from '../sync/PhaseDiagramSyncProvider';
import { DEFAULT_THEME } from '../theme';

type EventHandler = (...args: unknown[]) => unknown;

function createEventedMockPlotly() {
  const listenersByEl = new Map<HTMLElement, Map<string, Set<EventHandler>>>();
  const relayout = vi.fn().mockResolvedValue(undefined);
  const purge = vi.fn();

  const react = vi.fn(async (el: HTMLElement) => {
    // Emulate real Plotly.js attaching el.on / el.removeListener asynchronously during Plotly.react()
    await Promise.resolve();
    const target = el as HTMLElement & {
      on?: (name: string, fn: EventHandler) => void;
      removeListener?: (name: string, fn: EventHandler) => void;
    };
    if (!listenersByEl.has(el)) {
      const map = new Map<string, Set<EventHandler>>();
      listenersByEl.set(el, map);
      target.on = (name: string, fn: EventHandler) => {
        let set = map.get(name);
        if (!set) {
          set = new Set();
          map.set(name, set);
        }
        set.add(fn);
      };
      target.removeListener = (name: string, fn: EventHandler) => {
        map.get(name)?.delete(fn);
      };
    }
    return el;
  });

  const emit = (el: HTMLElement, name: string, payload?: unknown) => {
    const handlers = listenersByEl.get(el)?.get(name);
    if (!handlers) return;
    for (const fn of handlers) {
      fn(payload);
    }
  };

  const countListeners = (el: HTMLElement): number => {
    const map = listenersByEl.get(el);
    if (!map) return 0;
    let total = 0;
    for (const set of map.values()) total += set.size;
    return total;
  };

  const runtime: PlotlyRuntimeLike = {
    react,
    relayout,
    purge,
    toImage: vi.fn().mockResolvedValue('data:image/png;base64,MOCK'),
    Plots: { resize: vi.fn() },
  };

  return { runtime, react, relayout, purge, emit, countListeners };
}

function createMockThreeEngine() {
  const domElement = document.createElement('canvas');
  const rootGroup = new THREE.Group();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(4, 3, 5);
  const requestRender = vi.fn();
  const setBackground = vi.fn();
  const engine = {
    container: document.createElement('div'),
    scene: new THREE.Scene(),
    rootGroup,
    camera,
    renderer: { domElement } as unknown as THREE.WebGLRenderer,
    controls: { target: new THREE.Vector3(0, 0, 0) },
    scratch: {
      vec3A: new THREE.Vector3(),
      vec3B: new THREE.Vector3(),
      vec3C: new THREE.Vector3(),
      box3: new THREE.Box3(),
      mat4: new THREE.Matrix4(),
    },
    getViewport: () => ({ width: 400, height: 300, pixelRatio: 2 }),
    requestRender,
    setBackground,
    capturePngDataUrl: vi.fn(() => 'data:image/png;base64,MOCK'),
  } as unknown as ThreeSceneEngine;
  return { engine, domElement, rootGroup, requestRender, setBackground };
}

afterEach(() => {
  vi.restoreAllMocks();
  clearSchemaWarningCache();
});

describe('Performance, re-render isolation, and memory leak regressions', () => {
  it('keeps useMatsciPlot referentially stable across renders when passed fresh empty override objects', () => {
    const seen: MatsciPlotContextValue[] = [];
    function Probe({ tick }: { tick: number }) {
      const plotCtx = useMatsciPlot({
        locale: undefined,
        theme: undefined,
        texts: undefined,
        plotly: undefined,
      });
      seen.push(plotCtx);
      return <span>{tick}</span>;
    }

    const { rerender } = render(
      <MatsciPlotProvider>
        <Probe tick={1} />
      </MatsciPlotProvider>,
    );
    rerender(
      <MatsciPlotProvider>
        <Probe tick={2} />
      </MatsciPlotProvider>,
    );

    expect(seen).toHaveLength(2);
    expect(seen[0]).toBe(seen[1]);
  });

  it('binds Plotly DOM listeners after async Plotly.react attaches el.on and removes all listeners on unmount', async () => {
    const mock = createEventedMockPlotly();
    const onHover = vi.fn();
    let graphEl: HTMLElement | null = null;

    const { unmount } = render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <PlotlyHost
          data={[{ type: 'scatter', x: [0, 1], y: [1, 2] }]}
          layout={{}}
          onHover={onHover}
          onReady={(el) => {
            graphEl = el;
          }}
        />
      </MatsciPlotProvider>,
    );

    await waitFor(() => expect(graphEl).not.toBeNull());
    const el = graphEl!;
    expect(mock.countListeners(el)).toBe(6);

    mock.emit(el, 'plotly_hover', { points: [{ y: 1.25 }] });
    expect(onHover).toHaveBeenCalledTimes(1);
    expect(onHover).toHaveBeenCalledWith({ points: [{ y: 1.25 }] });

    unmount();
    expect(mock.countListeners(el)).toBe(0);
    expect(mock.purge).toHaveBeenCalledTimes(1);
  });

  it('updates linked Band + DOS hover crosshairs via Plotly.relayout without re-running Plotly.react', async () => {
    const mock = createEventedMockPlotly();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(16);
      return 1;
    });

    const { container } = render(
      <MatsciPlotProvider plotly={mock.runtime}>
        <EnergyRangeSyncProvider>
          <BandStructureChart data={SAMPLE_ELECTRONIC_DATA.band} />
          <DensityOfStatesChart data={SAMPLE_ELECTRONIC_DATA.dos} />
        </EnergyRangeSyncProvider>
      </MatsciPlotProvider>,
    );

    await waitFor(() => expect(mock.react).toHaveBeenCalledTimes(2));
    const hosts = container.querySelectorAll<HTMLElement>('[data-slot="plotly-host"]');
    expect(hosts).toHaveLength(2);
    await waitFor(() => expect(mock.countListeners(hosts[0])).toBe(6));

    // Fire multiple hover moves across different energies + unhover
    act(() => {
      mock.emit(hosts[0], 'plotly_hover', { points: [{ y: 0.4 }] });
    });
    act(() => {
      mock.emit(hosts[0], 'plotly_hover', { points: [{ y: 1.1 }] });
    });
    act(() => {
      mock.emit(hosts[0], 'plotly_unhover');
    });

    // Zero extra Plotly.react calls on hover; crosshair moves via relayout({ shapes })
    expect(mock.react).toHaveBeenCalledTimes(2);
    expect(mock.relayout).toHaveBeenCalled();
    const shapeCalls = mock.relayout.mock.calls.filter(
      ([, update]) => update && typeof update === 'object' && 'shapes' in update,
    );
    expect(shapeCalls.length).toBeGreaterThanOrEqual(4);
  });

  it('isolates volatile hoveredId updates so stable phase diagram consumers do not re-render on hover', () => {
    let stableRenders = 0;
    const hoveredValues: Array<string | null> = [];
    const onHoveredIdChange = vi.fn();
    let triggerHover: (id: string | null) => void = () => {};

    function StableChartConsumer() {
      stableRenders += 1;
      const stable = usePhaseDiagramStableSync();
      triggerHover = stable?.setHoveredId ?? triggerHover;
      return <div>{stable?.selectedId ?? 'none'}</div>;
    }

    function TableConsumer() {
      const sync = usePhaseDiagramSync();
      hoveredValues.push(sync?.hoveredId ?? null);
      return <div>{sync?.hoveredId ?? 'idle'}</div>;
    }

    render(
      <PhaseDiagramSyncProvider onHoveredIdChange={onHoveredIdChange}>
        <StableChartConsumer />
        <TableConsumer />
      </PhaseDiagramSyncProvider>,
    );

    expect(stableRenders).toBe(1);
    act(() => {
      triggerHover('mp-1');
      triggerHover('mp-2');
      triggerHover('mp-2'); // duplicate should be ignored
      triggerHover(null);
    });

    expect(stableRenders).toBe(1);
    expect(onHoveredIdChange).toHaveBeenCalledTimes(3);
    expect(onHoveredIdChange.mock.calls.map(([id]) => id)).toEqual(['mp-1', 'mp-2', null]);
    expect(hoveredValues[hoveredValues.length - 1]).toBeNull();
  });

  it('skips duplicate 3D geometry rebuilds, cancels queued hover RAF on pointerleave, and disposes all textures cleanly', () => {
    const mockCtx = {
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      measureText: vi.fn(() => ({ width: 24 })),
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
    const texDisposeSpy = vi.spyOn(THREE.CanvasTexture.prototype, 'dispose');

    const { engine, domElement, requestRender } = createMockThreeEngine();
    const onHover = vi.fn();
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame');
    let scheduledCb: FrameRequestCallback | null = null;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      scheduledCb = cb;
      return 42;
    });

    const scene = new PhaseDiagram3DScene(engine, DEFAULT_THEME, { onHover });
    scene.setData(SAMPLE_TERNARY_PHASE_DATA, null);
    const rendersAfterFirstBuild = requestRender.mock.calls.length;

    // Identical setData / setTheme / setVisibleStatuses should all no-op (no triple rebuild!)
    scene.setData(SAMPLE_TERNARY_PHASE_DATA, null);
    scene.setTheme(DEFAULT_THEME);
    scene.setVisibleStatuses({ stable: true, metastable: true, other: true });
    expect(requestRender.mock.calls.length).toBe(rendersAfterFirstBuild);

    // Queue a pointermove RAF then immediately leave canvas -> RAF must be cancelled
    domElement.dispatchEvent(new Event('pointermove'));
    expect(scheduledCb).not.toBeNull();
    domElement.dispatchEvent(new Event('pointerleave'));
    expect(cancelSpy).toHaveBeenCalledWith(42);

    const removeListenerSpy = vi.spyOn(domElement, 'removeEventListener');
    scene.dispose();
    expect(removeListenerSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function));
    expect(removeListenerSpy).toHaveBeenCalledWith('pointerup', expect.any(Function));
    expect(removeListenerSpy).toHaveBeenCalledWith('pointermove', expect.any(Function));
    expect(removeListenerSpy).toHaveBeenCalledWith('pointerleave', expect.any(Function));
    // 3 shared point/ring textures + 3 element labels + 5 energy tick labels + 3 inset triad labels = 14 CanvasTextures disposed
    expect(texDisposeSpy.mock.calls.length).toBeGreaterThanOrEqual(14);
  });

  it('skips executing lazy schema validators completely when NODE_ENV === "production"', () => {
    const originalEnv = process.env.NODE_ENV;
    const validator = vi.fn(() => okValidation());
    try {
      process.env.NODE_ENV = 'production';
      warnInvalidSchema('ProdChart', validator);
      expect(validator).not.toHaveBeenCalled();

      process.env.NODE_ENV = 'development';
      warnInvalidSchema('DevChart', validator);
      expect(validator).toHaveBeenCalledTimes(1);
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });
});
