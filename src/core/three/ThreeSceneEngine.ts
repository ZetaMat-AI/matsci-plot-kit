import * as THREE from 'three';
import {
  applyRendererOutputColorSpace,
  disposeThreeHierarchy,
  disposeThreeRenderer,
  loadOrbitControls,
  type OrbitControlsLike,
} from './threeCompat';

export interface ThreeViewportSize {
  width: number;
  height: number;
  pixelRatio: number;
}

export interface ThreeScratchBuffers {
  vec3A: THREE.Vector3;
  vec3B: THREE.Vector3;
  vec3C: THREE.Vector3;
  box3: THREE.Box3;
  mat4: THREE.Matrix4;
}

export interface ThreeRenderContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  viewport: ThreeViewportSize;
  elapsedMs: number;
  scratch: ThreeScratchBuffers;
}

export interface ThreeSceneEngineOptions {
  background?: number;
  fov?: number;
  near?: number;
  far?: number;
  cameraPosition?: readonly [number, number, number];
  cameraTarget?: readonly [number, number, number];
  minDistance?: number;
  maxDistance?: number;
  enablePan?: boolean;
  dampingFactor?: number;
  maxPixelRatio?: number;
  maxRenderPixels?: number;
  powerPreference?: WebGLPowerPreference;
  onBeforeRender?: (ctx: ThreeRenderContext) => boolean | void;
  onAfterRender?: (ctx: ThreeRenderContext) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export interface ThreeCapturePngOptions {
  background?: string;
  /** Optional top banner height in CSS pixels (scaled by pixelRatio) reserved above the 3D viewport for legends. */
  headerHeightPx?: number;
  overlay?: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    pixelRatio: number,
  ) => void;
}

/**
 * Framework-agnostic Three.js engine engineered for scientific 3D visualizations:
 * - On-demand render loop (zero idle GPU burn) with IntersectionObserver + visibilitychange auto-pause.
 * - Cached viewport dimensions (zero per-frame `getBoundingClientRect()` reflows).
 * - Reusable scratch math objects (zero per-frame GC allocations).
 * - On-demand PNG capture without permanent `preserveDrawingBuffer: true` penalty.
 * - In-place background/theme updates without WebGL context teardown.
 */
export class ThreeSceneEngine {
  readonly container: HTMLElement;
  readonly scene: THREE.Scene;
  readonly rootGroup: THREE.Group;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly scratch: ThreeScratchBuffers;

  controls: OrbitControlsLike | null = null;

  private readonly options: Required<
    Pick<
      ThreeSceneEngineOptions,
      | 'background'
      | 'fov'
      | 'near'
      | 'far'
      | 'cameraPosition'
      | 'cameraTarget'
      | 'minDistance'
      | 'maxDistance'
      | 'enablePan'
      | 'dampingFactor'
      | 'maxPixelRatio'
      | 'maxRenderPixels'
      | 'powerPreference'
    >
  > &
    Pick<
      ThreeSceneEngineOptions,
      'onBeforeRender' | 'onAfterRender' | 'onContextLost' | 'onContextRestored'
    >;

  private viewport: ThreeViewportSize = { width: 0, height: 0, pixelRatio: 1 };
  private readonly renderContext: ThreeRenderContext;
  private backgroundHex: number;
  private rafId: number | null = null;
  private isDisposed = false;
  private isVisible = true;
  private isDocumentVisible = true;
  private isContextLost = false;
  private startTimeMs = typeof performance !== 'undefined' ? performance.now() : 0;
  private intersectionObserver: IntersectionObserver | null = null;
  private controlsChangeListener: (() => void) | null = null;

  constructor(container: HTMLElement, options: ThreeSceneEngineOptions = {}) {
    this.container = container;
    this.options = {
      background: options.background ?? 0xffffff,
      fov: options.fov ?? 34,
      near: options.near ?? 0.1,
      far: options.far ?? 100,
      cameraPosition: options.cameraPosition ?? [4.2, 3.0, 5.0],
      cameraTarget: options.cameraTarget ?? [0, 0, 0],
      minDistance: options.minDistance ?? 1.8,
      maxDistance: options.maxDistance ?? 12,
      enablePan: options.enablePan ?? false,
      dampingFactor: options.dampingFactor ?? 0.08,
      maxPixelRatio: options.maxPixelRatio ?? 2,
      maxRenderPixels: options.maxRenderPixels ?? 2_000_000,
      powerPreference: options.powerPreference ?? 'high-performance',
      onBeforeRender: options.onBeforeRender,
      onAfterRender: options.onAfterRender,
      onContextLost: options.onContextLost,
      onContextRestored: options.onContextRestored,
    };

    this.scratch = {
      vec3A: new THREE.Vector3(),
      vec3B: new THREE.Vector3(),
      vec3C: new THREE.Vector3(),
      box3: new THREE.Box3(),
      mat4: new THREE.Matrix4(),
    };

    this.scene = new THREE.Scene();
    this.backgroundHex = this.options.background;
    this.scene.background = new THREE.Color(this.backgroundHex);

    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    this.camera = new THREE.PerspectiveCamera(
      this.options.fov,
      1,
      this.options.near,
      this.options.far,
    );
    this.camera.position.set(...this.options.cameraPosition);
    this.camera.lookAt(...this.options.cameraTarget);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: false,
      powerPreference: this.options.powerPreference,
    });
    applyRendererOutputColorSpace(this.renderer);
    this.renderer.setClearColor(this.backgroundHex, 1);

    this.renderContext = {
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      viewport: this.viewport,
      elapsedMs: 0,
      scratch: this.scratch,
    };

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.replaceChildren(this.renderer.domElement);

    this.bindLifecycleListeners();

    const initialW = Math.max(container.clientWidth, 1);
    const initialH = Math.max(container.clientHeight, 1);
    this.resize(initialW, initialH);
  }

  getViewport(): ThreeViewportSize {
    return this.viewport;
  }

  async initControls(): Promise<OrbitControlsLike | null> {
    if (this.isDisposed) return null;
    if (this.controls) return this.controls;
    const OrbitControlsCtor = await loadOrbitControls();
    if (this.isDisposed) return null;
    if (this.controls) return this.controls;

    const controls = new OrbitControlsCtor(this.camera, this.renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = this.options.dampingFactor;
    controls.enablePan = this.options.enablePan;
    controls.minDistance = this.options.minDistance;
    controls.maxDistance = this.options.maxDistance;
    controls.target.set(...this.options.cameraTarget);
    controls.update();

    this.controlsChangeListener = () => this.requestRender();
    controls.addEventListener('change', this.controlsChangeListener);
    this.controls = controls;
    this.requestRender();
    return controls;
  }

  updateCameraFraming(framing: {
    cameraPosition?: readonly [number, number, number];
    cameraTarget?: readonly [number, number, number];
    minDistance?: number;
    maxDistance?: number;
    reset?: boolean;
  }): void {
    if (this.isDisposed) return;
    if (framing.cameraPosition) this.options.cameraPosition = framing.cameraPosition;
    if (framing.cameraTarget) this.options.cameraTarget = framing.cameraTarget;
    if (framing.minDistance !== undefined) {
      this.options.minDistance = framing.minDistance;
      if (this.controls) this.controls.minDistance = framing.minDistance;
    }
    if (framing.maxDistance !== undefined) {
      this.options.maxDistance = framing.maxDistance;
      if (this.controls) this.controls.maxDistance = framing.maxDistance;
    }
    if (framing.reset) {
      this.resetCamera();
    }
  }

  setBackground(hexColor: number): void {
    if (this.isDisposed || this.backgroundHex === hexColor) return;
    this.backgroundHex = hexColor;
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(hexColor);
    } else {
      this.scene.background = new THREE.Color(hexColor);
    }
    this.renderer.setClearColor(hexColor, 1);
    this.requestRender();
  }

  resize(width: number, height: number): void {
    if (this.isDisposed) return;
    const safeWidth = Math.max(Math.round(width), 1);
    const safeHeight = Math.max(Math.round(height), 1);
    const deviceDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const cappedDpr = Math.min(deviceDpr, this.options.maxPixelRatio);
    const budgetScale = Math.sqrt(
      this.options.maxRenderPixels / Math.max(safeWidth * safeHeight, 1),
    );
    const pixelRatio = Math.max(0.75, Math.min(cappedDpr, budgetScale));

    if (
      this.viewport.width === safeWidth &&
      this.viewport.height === safeHeight &&
      Math.abs(this.viewport.pixelRatio - pixelRatio) < 1e-4
    ) {
      return;
    }

    this.viewport.width = safeWidth;
    this.viewport.height = safeHeight;
    this.viewport.pixelRatio = pixelRatio;
    this.camera.aspect = safeWidth / safeHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(safeWidth, safeHeight, false);
    this.requestRender();
  }

  resetCamera(): void {
    if (this.isDisposed) return;
    this.camera.position.set(...this.options.cameraPosition);
    if (this.controls) {
      const prevDamping = this.controls.enableDamping;
      this.controls.enableDamping = false;
      this.controls.target.set(...this.options.cameraTarget);
      this.controls.update();
      this.controls.enableDamping = prevDamping;
    } else {
      this.camera.lookAt(...this.options.cameraTarget);
    }
    this.requestRender();
  }

  clearRootGroup(): void {
    disposeThreeHierarchy(this.rootGroup);
    this.requestRender();
  }

  requestRender(): void {
    if (this.isDisposed || this.isContextLost || !this.isVisible || !this.isDocumentVisible) {
      return;
    }
    if (this.rafId !== null || typeof window === 'undefined') {
      return;
    }
    this.rafId = window.requestAnimationFrame(this.handleFrame);
  }

  renderNow(): void {
    if (this.isDisposed || this.isContextLost) return;
    this.renderContext.elapsedMs =
      (typeof performance !== 'undefined' ? performance.now() : 0) - this.startTimeMs;

    const needsMore = Boolean(this.options.onBeforeRender?.(this.renderContext));
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, this.viewport.width, this.viewport.height);
    this.renderer.render(this.scene, this.camera);
    this.options.onAfterRender?.(this.renderContext);

    if (needsMore) {
      this.requestRender();
    }
  }

  capturePngDataUrl(options?: ThreeCapturePngOptions): string {
    if (this.isDisposed || this.isContextLost) return '';
    // Synchronous render guarantees a fresh drawing buffer without permanent preserveDrawingBuffer overhead.
    this.renderNow();
    const glCanvas = this.renderer.domElement;
    if (!options?.overlay && !options?.background && !options?.headerHeightPx) {
      return glCanvas.toDataURL('image/png');
    }
    if (typeof document === 'undefined') {
      return glCanvas.toDataURL('image/png');
    }
    const pixelRatio = this.viewport.pixelRatio || 1;
    const headerOffsetPx = Math.max(0, Math.round((options.headerHeightPx ?? 0) * pixelRatio));
    const outCanvas = document.createElement('canvas');
    outCanvas.width = glCanvas.width;
    outCanvas.height = glCanvas.height + headerOffsetPx;
    const ctx2d = outCanvas.getContext('2d');
    if (!ctx2d) {
      return glCanvas.toDataURL('image/png');
    }
    if (options.background) {
      ctx2d.fillStyle = options.background;
      ctx2d.fillRect(0, 0, outCanvas.width, outCanvas.height);
    }
    ctx2d.drawImage(glCanvas, 0, headerOffsetPx);
    options.overlay?.(ctx2d, outCanvas.width, outCanvas.height, pixelRatio);
    return outCanvas.toDataURL('image/png');
  }

  dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;

    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.unbindLifecycleListeners();

    if (this.controls) {
      if (this.controlsChangeListener) {
        this.controls.removeEventListener('change', this.controlsChangeListener);
      }
      this.controls.dispose();
      this.controls = null;
    }

    disposeThreeHierarchy(this.scene);
    disposeThreeRenderer(this.renderer, true);
    this.renderer.domElement.remove();
  }

  private readonly handleFrame = (): void => {
    this.rafId = null;
    if (this.isDisposed || this.isContextLost || !this.isVisible || !this.isDocumentVisible) {
      return;
    }
    const controlsMoved = Boolean(this.controls?.update());
    this.renderNow();
    if (controlsMoved) {
      this.requestRender();
    }
  };

  private readonly handleVisibilityChange = (): void => {
    this.isDocumentVisible = typeof document === 'undefined' ? true : !document.hidden;
    if (this.isDocumentVisible && this.isVisible) {
      this.requestRender();
    }
  };

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.isContextLost = true;
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.options.onContextLost?.();
  };

  private readonly handleContextRestored = (): void => {
    this.isContextLost = false;
    applyRendererOutputColorSpace(this.renderer);
    this.renderer.setClearColor(this.backgroundHex, 1);
    if (this.viewport.width > 0 && this.viewport.height > 0) {
      this.renderer.setPixelRatio(this.viewport.pixelRatio);
      this.renderer.setSize(this.viewport.width, this.viewport.height, false);
    }
    this.options.onContextRestored?.();
    this.requestRender();
  };

  private bindLifecycleListeners(): void {
    if (typeof document !== 'undefined') {
      this.isDocumentVisible = !document.hidden;
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
      false,
    );
    if (typeof IntersectionObserver !== 'undefined') {
      this.intersectionObserver = new IntersectionObserver((entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        this.isVisible = visible;
        if (visible && this.isDocumentVisible) {
          this.requestRender();
        }
      });
      this.intersectionObserver.observe(this.container);
    }
  }

  private unbindLifecycleListeners(): void {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
    );
    this.intersectionObserver?.disconnect();
    this.intersectionObserver = null;
  }
}
