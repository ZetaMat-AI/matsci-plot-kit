import { clsx } from 'clsx';
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type Ref,
} from 'react';
import { useResizeObserver } from 'use-resize-observer';
import { useMatsciPlot } from '../../provider/MatsciPlotProvider';
import { parseHexColorToNumber } from '../../theme/resolveTheme';
import type { MatsciPlotThemeInput } from '../../theme/types';
import { triggerDataUrlDownload } from '../domUtils';
import {
  ThreeSceneEngine,
  type ThreeCapturePngOptions,
  type ThreeSceneEngineOptions,
} from './ThreeSceneEngine';

// @agent-extract-start:three-host-types
export interface ThreeHostHandle {
  exportPng: (options?: ThreeCapturePngOptions & { filename?: string }) => string;
  resetCamera: () => void;
  requestRender: () => void;
  getEngine: () => ThreeSceneEngine | null;
}

export interface ThreeHostProps {
  /** Engine initialization options (camera framing, DPR budget, render hooks). */
  engineOptions?: Omit<ThreeSceneEngineOptions, 'background'>;
  /** Optional explicit background override; defaults to active MatsciPlot theme surface color. */
  background?: number;
  /** Optional theme override synced in-place without recreating the WebGL context. */
  theme?: MatsciPlotThemeInput;
  /** Invoked once after WebGL engine & OrbitControls initialize so domain scenes can populate `engine.rootGroup`. */
  onSceneReady?: (engine: ThreeSceneEngine) => void | (() => void);
  /** Invoked if WebGL initialization fails (e.g. headless environment without WebGL). */
  onError?: (error: Error) => void;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<ThreeHostHandle>;
}
// @agent-extract-end:three-host-types

/**
 * React 19 native Three.js viewport wrapper over `ThreeSceneEngine`:
 * - Keeps WebGL context alive across theme/data updates.
 * - ResizeObserver-driven adaptive DPR sizing.
 * - Strict GPU resource disposal & context loss on unmount.
 */
export function ThreeHost({
  engineOptions,
  background,
  theme,
  onSceneReady,
  onError,
  className,
  style,
  ref,
}: ThreeHostProps) {
  const plotCtx = useMatsciPlot({ theme });
  const resolvedBackground = useMemo(
    () => background ?? parseHexColorToNumber(plotCtx.theme.surface, 0xffffff),
    [background, plotCtx.theme.surface],
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ThreeSceneEngine | null>(null);
  const initialBackgroundRef = useRef(resolvedBackground);
  const engineOptionsRef = useRef(engineOptions);
  const onSceneReadyRef = useRef(onSceneReady);
  const onErrorRef = useRef(onError);

  useLayoutEffect(() => {
    engineOptionsRef.current = engineOptions;
    onSceneReadyRef.current = onSceneReady;
    onErrorRef.current = onError;
  });

  useResizeObserver<HTMLDivElement>({
    ref: containerRef,
    onResize: ({ width, height }) => {
      if (width && height && engineRef.current) {
        engineRef.current.resize(width, height);
      }
    },
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let sceneCleanup: (() => void) | undefined;

    try {
      const engine = new ThreeSceneEngine(container, {
        ...engineOptionsRef.current,
        background: initialBackgroundRef.current,
        onBeforeRender: (ctx) => engineOptionsRef.current?.onBeforeRender?.(ctx),
        onAfterRender: (ctx) => engineOptionsRef.current?.onAfterRender?.(ctx),
        onContextLost: () => engineOptionsRef.current?.onContextLost?.(),
        onContextRestored: () => engineOptionsRef.current?.onContextRestored?.(),
      });
      engineRef.current = engine;

      void engine
        .initControls()
        .then(() => {
          if (disposed) return;
          const cleanup = onSceneReadyRef.current?.(engine);
          if (typeof cleanup === 'function') {
            sceneCleanup = cleanup;
          }
          engine.requestRender();
        })
        .catch((err: unknown) => {
          if (disposed) return;
          const error = err instanceof Error ? err : new Error(String(err));
          onErrorRef.current?.(error);
        });

      return () => {
        disposed = true;
        sceneCleanup?.();
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err: unknown) {
      const error = err instanceof Error ? err : new Error(String(err));
      onErrorRef.current?.(error);
      return undefined;
    }
  }, []);

  // Keep camera framing synced if engineOptions framing changes (e.g., Ternary <-> Quaternary)
  const camPosKey = engineOptions?.cameraPosition?.join(',') ?? '';
  const camTargetKey = engineOptions?.cameraTarget?.join(',') ?? '';
  const minDist = engineOptions?.minDistance;
  const maxDist = engineOptions?.maxDistance;
  const isFirstFramingSyncRef = useRef(true);
  useEffect(() => {
    if (isFirstFramingSyncRef.current) {
      isFirstFramingSyncRef.current = false;
      return;
    }
    engineRef.current?.updateCameraFraming({
      cameraPosition: engineOptionsRef.current?.cameraPosition,
      cameraTarget: engineOptionsRef.current?.cameraTarget,
      minDistance: minDist,
      maxDistance: maxDist,
      reset: true,
    });
  }, [camPosKey, camTargetKey, minDist, maxDist]);

  // Update background in-place when theme switches without tearing down WebGL context.
  useEffect(() => {
    engineRef.current?.setBackground(resolvedBackground);
  }, [resolvedBackground]);

  useImperativeHandle(
    ref,
    () => ({
      exportPng: (options) => {
        const engine = engineRef.current;
        if (!engine) return '';
        const dataUrl = engine.capturePngDataUrl(options);
        if (options?.filename && dataUrl) {
          triggerDataUrlDownload(dataUrl, options.filename);
        }
        return dataUrl;
      },
      resetCamera: () => {
        engineRef.current?.resetCamera();
      },
      requestRender: () => {
        engineRef.current?.requestRender();
      },
      getEngine: () => engineRef.current,
    }),
    [],
  );

  return (
    <div
      ref={containerRef}
      className={clsx('mpk-host-canvas', className)}
      data-slot="three-host"
      style={style}
    />
  );
}
