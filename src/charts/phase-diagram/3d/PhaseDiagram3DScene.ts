import * as THREE from 'three';
import {
  disposeThreeHierarchy,
  markSharedThreeResource,
  type ThreeRenderContext,
  type ThreeSceneEngine,
} from '../../../core/three';
import type {
  MulticomponentPhasePoint,
  QuaternaryPhaseDiagramData,
  TernaryPhaseDiagramData,
} from '../../../schemas/phaseDiagram';
import { areNumericRangesEqual, type NumericRange } from '../../../sync/rangeUtils';
import type { PhaseStatusKey, PhaseStatusVisibility } from '../../../sync/PhaseDiagramSyncProvider';
import { parseHexColorToNumber, themeToThreePalette } from '../../../theme/resolveTheme';
import type { MatsciPlotThemeTokens, ThreeThemePalette } from '../../../theme/types';
import { classifyPhasePointStatus } from '../shared/phaseDiagramControls';
import {
  buildTernaryHullBuffers,
  computeAdaptivePointPixelSize,
  computeNiceTicks,
  computeTernaryEnergyRange,
  projectQuaternaryPointInto,
  projectTernaryPointInto,
  TERNARY_BASE_CORNERS,
  TERNARY_PRISM_BASE_Y,
  TERNARY_PRISM_HEIGHT,
  TETRAHEDRON_CORNERS,
} from './geometry';

export type Multicomponent3DData = TernaryPhaseDiagramData | QuaternaryPhaseDiagramData;

export interface Phase3DHoverPayload {
  point: MulticomponentPhasePoint;
  clientX: number;
  clientY: number;
}

export interface PhaseDiagram3DSceneCallbacks {
  onSelect?: (id: string | null) => void;
  onHover?: (payload: Phase3DHoverPayload | null) => void;
}

export interface Phase3DExportLegendItem {
  label: string;
  color: string;
  filled: boolean;
}

interface StatusBatch {
  status: PhaseStatusKey;
  pointsMesh: THREE.Points;
  records: MulticomponentPhasePoint[];
}

const STATUS_DRAW_ORDER: readonly PhaseStatusKey[] = ['other', 'metastable', 'stable'];
const PICK_RADIUS_PX = 12;
const SELECTION_PULSE_MS = 1200;
const QUATERNARY_FALLBACK_FACE_HEX = [0x4f83bd, 0x4f9d73, 0x8d68b2, 0xc96f61] as const;

function createCirclePointTexture(filled: boolean): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const center = size / 2;
  const radius = size * 0.38;
  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(center, center, radius, 0, Math.PI * 2);
  if (filled) {
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = size * 0.04;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = size * 0.14;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(center, center, radius * 0.58, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return markSharedThreeResource(tex);
}

function createRingSpriteTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.39, 0, Math.PI * 2);
  ctx.lineWidth = size * 0.12;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return markSharedThreeResource(tex);
}

function createLabelSprite(
  text: string,
  color: string,
  fontSize = 36,
  scaleFactor = 0.26,
): THREE.Sprite {
  if (typeof document === 'undefined') {
    return new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }));
  }
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = `600 ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, sans-serif`;
  if (ctx) {
    ctx.font = font;
    const metrics = ctx.measureText(text);
    const padX = 16;
    const padY = 12;
    canvas.width = Math.max(64, Math.ceil(metrics.width + padX * 2));
    canvas.height = Math.max(48, Math.ceil(fontSize * 1.35 + padY * 2));
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  const aspect = canvas.width / Math.max(canvas.height, 1);
  sprite.scale.set(scaleFactor * aspect, scaleFactor, 1);
  return sprite;
}

/**
 * Framework-agnostic Three.js 3D phase diagram controller for Ternary 3D Prisms and Quaternary 3D Tetrahedra.
 * - Mutates visibility, selection, energy range, and theme IN PLACE (never recreates WebGL context).
 * - Uses per-status THREE.Points batches so legend toggles are O(1) instant.
 * - Zero per-frame getBoundingClientRect() or Vector3 allocations.
 */
export class PhaseDiagram3DScene {
  private readonly engine: ThreeSceneEngine;
  private readonly contentGroup = new THREE.Group();
  private readonly axisGroup = new THREE.Group();
  private readonly insetScene = new THREE.Scene();
  private readonly insetCamera = new THREE.OrthographicCamera(-1.1, 1.1, 1.1, -1.1, 0.1, 10);
  private readonly insetTriad = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndcPointer = new THREE.Vector2();

  private readonly filledPointTexture: THREE.CanvasTexture | null;
  private readonly openPointTexture: THREE.CanvasTexture | null;
  private readonly ringTexture: THREE.CanvasTexture | null;

  private readonly selectionRing: THREE.Sprite;
  private readonly hoverRing: THREE.Sprite;

  private statusBatches: StatusBatch[] = [];
  private positionsById = new Map<string, THREE.Vector3>();
  private statusById = new Map<string, PhaseStatusKey>();
  private currentData: Multicomponent3DData | null = null;
  private currentTheme: MatsciPlotThemeTokens;
  private cachedPalette: ThreeThemePalette;
  private currentEnergyRange: NumericRange | null = null;
  private activeEnergyRange: NumericRange = [-1.5, 0];
  private metastableThresholdMev = 50;
  private basePxSize = 5.6;
  private lastPixelRatio = 1;
  private hasBuiltData = false;
  private visibleStatuses: PhaseStatusVisibility = { stable: true, metastable: true, other: true };
  private selectedId: string | null = null;
  private hoveredId: string | null = null;
  private selectionPulsePending = false;
  private selectionPulseStartMs: number | null = null;
  private ternaryEdgeIndex = 0;
  private ternaryTickSprites: Array<{ sprite: THREE.Sprite; y: number }> = [];
  private ternaryTickLine: THREE.LineSegments | null = null;

  private callbacks: PhaseDiagram3DSceneCallbacks;
  private pointerDownState: {
    pointerId: number;
    x: number;
    y: number;
    dragged: boolean;
  } | null = null;
  private pendingPointerEvent: PointerEvent | null = null;
  private pointerRafId: number | null = null;
  private isDisposed = false;

  constructor(
    engine: ThreeSceneEngine,
    theme: MatsciPlotThemeTokens,
    callbacks: PhaseDiagram3DSceneCallbacks = {},
  ) {
    this.engine = engine;
    this.currentTheme = theme;
    this.cachedPalette = themeToThreePalette(theme);
    this.callbacks = callbacks;

    this.filledPointTexture = createCirclePointTexture(true);
    this.openPointTexture = createCirclePointTexture(false);
    this.ringTexture = createRingSpriteTexture();

    const palette = this.cachedPalette;
    this.selectionRing = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.ringTexture ?? undefined,
        color: palette.selectionHex,
        transparent: true,
        depthTest: false,
      }),
    );
    this.selectionRing.visible = false;
    this.selectionRing.renderOrder = 10;

    this.hoverRing = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.ringTexture ?? undefined,
        color: palette.inkHex,
        transparent: true,
        opacity: 0.72,
        depthTest: false,
      }),
    );
    this.hoverRing.visible = false;
    this.hoverRing.renderOrder = 9;

    this.engine.rootGroup.add(
      this.contentGroup,
      this.axisGroup,
      this.selectionRing,
      this.hoverRing,
    );
    this.initInsetAxisTriad();
    this.bindPointerEvents();
  }

  setCallbacks(callbacks: PhaseDiagram3DSceneCallbacks): void {
    this.callbacks = callbacks;
  }

  setData(
    data: Multicomponent3DData | null,
    energyRange?: NumericRange | null,
    metastableThresholdMev?: number,
  ): void {
    const normalizedRange = energyRange ?? null;
    const nextThreshold =
      metastableThresholdMev ?? data?.metastableThresholdMev ?? this.metastableThresholdMev;
    if (
      this.hasBuiltData &&
      this.currentData === data &&
      areNumericRangesEqual(this.currentEnergyRange, normalizedRange) &&
      this.metastableThresholdMev === nextThreshold
    ) {
      return;
    }
    this.currentData = data;
    this.currentEnergyRange = normalizedRange;
    this.metastableThresholdMev = nextThreshold;
    this.hasBuiltData = true;
    this.rebuildGeometry();
  }

  setMetastableThresholdMev(thresholdMev: number): void {
    if (!Number.isFinite(thresholdMev) || this.metastableThresholdMev === thresholdMev) return;
    this.metastableThresholdMev = thresholdMev;
    if (this.currentData) {
      this.rebuildGeometry();
    }
  }

  setEnergyRange(energyRange: NumericRange | null): void {
    if (areNumericRangesEqual(this.currentEnergyRange, energyRange)) return;
    this.currentEnergyRange = energyRange;
    if (this.currentData?.dimension === 3) {
      this.rebuildGeometry();
    }
  }

  setTheme(theme: MatsciPlotThemeTokens): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    const palette = themeToThreePalette(theme);
    this.cachedPalette = palette;
    this.engine.setBackground(palette.background);
    (this.selectionRing.material as THREE.SpriteMaterial).color.setHex(palette.selectionHex);
    (this.hoverRing.material as THREE.SpriteMaterial).color.setHex(palette.inkHex);
    if (this.currentData) {
      this.rebuildGeometry();
    }
  }

  /**
   * O(1) instant status visibility toggle — zero allocations, zero WebGL context churn!
   */
  setVisibleStatuses(next: PhaseStatusVisibility): void {
    if (
      this.visibleStatuses.stable === next.stable &&
      this.visibleStatuses.metastable === next.metastable &&
      this.visibleStatuses.other === next.other &&
      this.statusBatches.length > 0
    ) {
      return;
    }
    this.visibleStatuses = next;
    for (const batch of this.statusBatches) {
      batch.pointsMesh.visible = next[batch.status];
    }
    if (this.hoveredId !== null) {
      const hoveredStatus = this.statusById.get(this.hoveredId);
      if (!hoveredStatus || !next[hoveredStatus]) {
        this.hoveredId = null;
        this.hoverRing.visible = false;
        this.callbacks.onHover?.(null);
      }
    }
    this.syncSelectionRingPosition(false);
    this.engine.requestRender();
  }

  setSelectedId(id: string | null): void {
    if (this.selectedId === id) return;
    this.selectedId = id;
    if (id !== null && this.hoveredId === id && this.hoverRing.visible) {
      this.hoverRing.visible = false;
    }
    this.syncSelectionRingPosition(true);
    this.engine.requestRender();
  }

  handleBeforeRender(ctx: ThreeRenderContext): boolean {
    let needsMore = false;

    // Keep screen-space point sizes crisp if DPR changed dynamically on resize/fullscreen
    if (Math.abs(ctx.viewport.pixelRatio - this.lastPixelRatio) > 1e-4) {
      this.lastPixelRatio = ctx.viewport.pixelRatio;
      for (const batch of this.statusBatches) {
        const mat = batch.pointsMesh.material as THREE.PointsMaterial;
        mat.size =
          (batch.status === 'stable' ? this.basePxSize + 1.2 : this.basePxSize) *
          this.lastPixelRatio;
      }
    }

    if (this.selectionRing.visible) {
      const baseScale = this.computeWorldScaleForPixels(14, this.selectionRing.position, ctx);
      let pulse = 1;
      if (this.selectionPulsePending) {
        this.selectionPulsePending = false;
        this.selectionPulseStartMs = ctx.elapsedMs;
      }
      if (this.selectionPulseStartMs !== null) {
        const elapsed = ctx.elapsedMs - this.selectionPulseStartMs;
        if (elapsed >= 0 && elapsed < SELECTION_PULSE_MS) {
          pulse = 1 + 0.25 * Math.sin((elapsed / SELECTION_PULSE_MS) * Math.PI * 2);
          needsMore = true;
        } else {
          this.selectionPulseStartMs = null;
        }
      }
      this.selectionRing.scale.set(baseScale * pulse, baseScale * pulse, 1);
    }

    if (this.hoverRing.visible) {
      const hoverScale = this.computeWorldScaleForPixels(12, this.hoverRing.position, ctx);
      this.hoverRing.scale.set(hoverScale, hoverScale, 1);
    }

    if (this.currentData?.dimension === 3) {
      this.updateTernaryAxisAnchor(ctx);
    }

    return needsMore;
  }

  handleAfterRender(ctx: ThreeRenderContext): void {
    // Render scissor-clipped XYZ orientation triad in bottom-left using cached viewport (ZERO reflow!).
    const sizePx = Math.min(
      82,
      Math.max(54, Math.round(Math.min(ctx.viewport.width, ctx.viewport.height) * 0.16)),
    );
    const margin = 10;
    this.insetTriad.quaternion.copy(ctx.camera.quaternion).invert();

    const prevAutoClear = ctx.renderer.autoClear;
    ctx.renderer.autoClear = false;
    ctx.renderer.clearDepth();
    ctx.renderer.setScissorTest(true);
    ctx.renderer.setViewport(margin, margin, sizePx, sizePx);
    ctx.renderer.setScissor(margin, margin, sizePx, sizePx);
    ctx.renderer.render(this.insetScene, this.insetCamera);
    ctx.renderer.setScissorTest(false);
    ctx.renderer.setViewport(0, 0, ctx.viewport.width, ctx.viewport.height);
    ctx.renderer.autoClear = prevAutoClear;
  }

  exportPngDataUrl(legendItems?: readonly Phase3DExportLegendItem[]): string {
    const hasLegend = Boolean(legendItems && legendItems.length > 0);
    const headerCssPx = hasLegend ? 44 : 0;
    return this.engine.capturePngDataUrl({
      background: this.cachedPalette.exportBackground,
      headerHeightPx: headerCssPx,
      overlay: hasLegend
        ? (ctx, width, _height, pixelRatio) => {
            const items = legendItems ?? [];
            const headerH = Math.round(headerCssPx * pixelRatio);
            const fontPx = Math.round(13 * pixelRatio);
            const radius = Math.round(4.5 * pixelRatio);
            const dotGap = Math.round(8 * pixelRatio);
            const itemGap = Math.round(22 * pixelRatio);

            ctx.save();
            ctx.fillStyle = this.cachedPalette.exportBackground;
            ctx.fillRect(0, 0, width, headerH);
            ctx.strokeStyle = this.currentTheme.border;
            ctx.lineWidth = Math.max(1, Math.round(pixelRatio));
            ctx.beginPath();
            ctx.moveTo(0, headerH - ctx.lineWidth / 2);
            ctx.lineTo(width, headerH - ctx.lineWidth / 2);
            ctx.stroke();

            ctx.font = `600 ${fontPx}px ${this.currentTheme.fontFamily}`;
            ctx.textBaseline = 'middle';

            const measured = items.map((item) => ({
              item,
              width: radius * 2 + dotGap + ctx.measureText(item.label).width,
            }));
            const totalW =
              measured.reduce((acc, m) => acc + m.width, 0) +
              Math.max(0, measured.length - 1) * itemGap;
            let cursorX = Math.max(Math.round(16 * pixelRatio), Math.round((width - totalW) / 2));
            const centerY = Math.round(headerH / 2);

            for (const entry of measured) {
              if (cursorX + entry.width > width - Math.round(12 * pixelRatio)) break;
              ctx.beginPath();
              ctx.arc(cursorX + radius, centerY, radius, 0, Math.PI * 2);
              if (entry.item.filled) {
                ctx.fillStyle = entry.item.color;
                ctx.fill();
              } else {
                ctx.fillStyle = this.cachedPalette.exportBackground;
                ctx.fill();
                ctx.strokeStyle = entry.item.color;
                ctx.lineWidth = Math.max(1.5, 2 * pixelRatio);
                ctx.stroke();
              }
              ctx.fillStyle = this.currentTheme.ink;
              ctx.fillText(entry.item.label, cursorX + radius * 2 + dotGap, centerY);
              cursorX += entry.width + itemGap;
            }
            ctx.restore();
          }
        : undefined,
    });
  }

  dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.unbindPointerEvents();
    this.cancelPendingPointerFrame();
    this.callbacks = {};
    this.currentData = null;
    this.engine.renderer.domElement.style.cursor = '';

    disposeThreeHierarchy(this.contentGroup);
    disposeThreeHierarchy(this.axisGroup);
    disposeThreeHierarchy(this.insetScene);

    this.engine.rootGroup.remove(
      this.contentGroup,
      this.axisGroup,
      this.selectionRing,
      this.hoverRing,
    );

    this.selectionRing.material.dispose();
    this.hoverRing.material.dispose();
    this.filledPointTexture?.dispose();
    this.openPointTexture?.dispose();
    this.ringTexture?.dispose();
    this.statusBatches = [];
    this.ternaryTickSprites = [];
    this.ternaryTickLine = null;
    this.positionsById.clear();
    this.statusById.clear();
  }

  private cancelPendingPointerFrame(): void {
    this.pendingPointerEvent = null;
    if (this.pointerRafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.pointerRafId);
      this.pointerRafId = null;
    }
  }

  private rebuildGeometry(): void {
    disposeThreeHierarchy(this.contentGroup);
    disposeThreeHierarchy(this.axisGroup);
    this.statusBatches = [];
    this.ternaryTickSprites = [];
    this.ternaryTickLine = null;
    this.positionsById.clear();
    this.statusById.clear();
    if (this.hoveredId !== null || this.hoverRing.visible) {
      this.hoveredId = null;
      this.hoverRing.visible = false;
      this.callbacks.onHover?.(null);
    }

    const data = this.currentData;
    if (!data || data.points.length === 0) {
      this.selectionRing.visible = false;
      this.hoverRing.visible = false;
      this.engine.requestRender();
      return;
    }

    const palette = this.cachedPalette;
    const energyRange =
      data.dimension === 3
        ? (this.currentEnergyRange ?? computeTernaryEnergyRange(data.points))
        : ([-1, 0] as NumericRange);
    this.activeEnergyRange = energyRange;

    // 1. Project every point into 3D space and classify dynamically by active threshold
    const grouped: Record<PhaseStatusKey, MulticomponentPhasePoint[]> = {
      stable: [],
      metastable: [],
      other: [],
    };
    for (const pt of data.points) {
      const pos = new THREE.Vector3();
      if (data.dimension === 3) {
        projectTernaryPointInto(pt.fractions, pt.formationEnergy, energyRange, pos);
      } else {
        projectQuaternaryPointInto(pt.fractions, pos);
      }
      const effectiveStatus = classifyPhasePointStatus(pt, this.metastableThresholdMev);
      this.positionsById.set(pt.id, pos);
      this.statusById.set(pt.id, effectiveStatus);
      if (pt.materialId) {
        this.positionsById.set(pt.materialId, pos);
        this.statusById.set(pt.materialId, effectiveStatus);
      }
      grouped[effectiveStatus].push(pt);
    }

    // 2. Build wireframe frame, element vertex labels, and hull surfaces/edges
    if (data.dimension === 3) {
      this.buildTernaryPrismStructure(data, energyRange, palette);
      const hull = buildTernaryHullBuffers(this.positionsById, data.hullFacets);
      this.addHullGeometry(
        hull.trianglePositions,
        hull.edgePositions,
        palette.hullFillHex,
        palette.hullHex,
        0.11,
        0.72,
      );
    } else {
      this.buildQuaternaryTetrahedronStructure(data, palette);
      this.buildQuaternaryColoredHull(data);
    }

    // 3. Build 3 per-status THREE.Points batches (O(1) visibility toggling)
    const pixelRatio = this.engine.getViewport().pixelRatio;
    const basePxSize = computeAdaptivePointPixelSize(data.points.length);
    this.lastPixelRatio = pixelRatio;
    this.basePxSize = basePxSize;

    STATUS_DRAW_ORDER.forEach((status, orderIdx) => {
      const records = grouped[status];
      const coords = new Float32Array(records.length * 3);
      for (let i = 0; i < records.length; i += 1) {
        const pos = this.positionsById.get(records[i].id);
        if (!pos) continue;
        coords[i * 3] = pos.x;
        coords[i * 3 + 1] = pos.y;
        coords[i * 3 + 2] = pos.z;
      }

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(coords, 3));
      const isStable = status === 'stable';
      const colorHex =
        status === 'stable'
          ? palette.stableHex
          : status === 'metastable'
            ? palette.metastableHex
            : palette.otherHex;
      const mat = new THREE.PointsMaterial({
        color: colorHex,
        size: (isStable ? basePxSize + 1.2 : basePxSize) * pixelRatio,
        sizeAttenuation: false,
        map: (isStable ? this.filledPointTexture : this.openPointTexture) ?? undefined,
        transparent: true,
        alphaTest: 0.45,
        depthWrite: isStable,
      });

      const pointsMesh = new THREE.Points(geom, mat);
      pointsMesh.renderOrder = 3 + orderIdx;
      pointsMesh.visible = this.visibleStatuses[status];
      this.contentGroup.add(pointsMesh);
      this.statusBatches.push({ status, pointsMesh, records });
    });

    this.syncSelectionRingPosition(false);
    this.engine.requestRender();
  }

  private addHullGeometry(
    triPositions: Float32Array,
    edgePositions: Float32Array,
    fillHex: number,
    edgeHex: number,
    fillOpacity: number,
    edgeOpacity: number,
  ): void {
    if (triPositions.length > 0) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(triPositions, 3));
      const mat = new THREE.MeshBasicMaterial({
        color: fillHex,
        transparent: true,
        opacity: fillOpacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.renderOrder = 1;
      this.contentGroup.add(mesh);
    }
    if (edgePositions.length > 0) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(edgePositions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: edgeHex,
        transparent: true,
        opacity: edgeOpacity,
      });
      const lines = new THREE.LineSegments(geom, mat);
      lines.renderOrder = 2;
      this.contentGroup.add(lines);
    }
  }

  private buildTernaryPrismStructure(
    data: TernaryPhaseDiagramData,
    energyRange: NumericRange,
    palette: ReturnType<typeof themeToThreePalette>,
  ): void {
    const basePts = TERNARY_BASE_CORNERS.map((c) => new THREE.Vector3(c[0], c[1], c[2]));
    const topPts = basePts.map(
      (p) => new THREE.Vector3(p.x, TERNARY_PRISM_BASE_Y + TERNARY_PRISM_HEIGHT, p.z),
    );

    const frameSegments: number[] = [];
    const pushSeg = (a: THREE.Vector3, b: THREE.Vector3) => {
      frameSegments.push(a.x, a.y, a.z, b.x, b.y, b.z);
    };
    for (let i = 0; i < 3; i += 1) {
      const next = (i + 1) % 3;
      pushSeg(basePts[i], basePts[next]);
      pushSeg(topPts[i], topPts[next]);
      pushSeg(basePts[i], topPts[i]);
    }

    const frameGeom = new THREE.BufferGeometry();
    frameGeom.setAttribute('position', new THREE.Float32BufferAttribute(frameSegments, 3));
    const frameMat = new THREE.LineDashedMaterial({
      color: palette.gridHex,
      dashSize: 0.08,
      gapSize: 0.06,
      transparent: true,
      opacity: 0.45,
    });
    const frameLines = new THREE.LineSegments(frameGeom, frameMat);
    frameLines.computeLineDistances();
    this.contentGroup.add(frameLines);

    // Element vertex labels above top corners
    data.elements.forEach((symbol, i) => {
      const sprite = createLabelSprite(symbol, palette.ink, 40, 0.28);
      sprite.position.set(topPts[i].x * 1.07, topPts[i].y + 0.16, topPts[i].z * 1.07);
      this.contentGroup.add(sprite);
    });

    // Build ticks along anchor edge 0 (dynamically snapped in handleBeforeRender)
    this.rebuildTernaryEnergyTicks(energyRange, palette);
  }

  private rebuildTernaryEnergyTicks(
    energyRange: NumericRange,
    palette: ReturnType<typeof themeToThreePalette>,
  ): void {
    disposeThreeHierarchy(this.axisGroup);
    this.ternaryTickSprites = [];
    this.ternaryTickLine = null;
    const corner = TERNARY_BASE_CORNERS[this.ternaryEdgeIndex];
    const ticks = computeNiceTicks(energyRange[0], energyRange[1], 5);
    const span = Math.max(energyRange[1] - energyRange[0], 0.05);

    const tickLines: number[] = [];
    for (const val of ticks) {
      const t = (val - energyRange[0]) / span;
      const y = TERNARY_PRISM_BASE_Y + t * TERNARY_PRISM_HEIGHT;
      tickLines.push(corner[0], y, corner[2], corner[0] * 1.06, y, corner[2] * 1.06);
      const label = createLabelSprite(val.toFixed(2), palette.inkMuted, 28, 0.18);
      label.position.set(corner[0] * 1.16, y, corner[2] * 1.16);
      this.axisGroup.add(label);
      this.ternaryTickSprites.push({ sprite: label, y });
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(tickLines, 3));
    const mat = new THREE.LineBasicMaterial({
      color: palette.gridHex,
      transparent: true,
      opacity: 0.6,
    });
    const lines = new THREE.LineSegments(geom, mat);
    this.ternaryTickLine = lines;
    this.axisGroup.add(lines);
  }

  private repositionTernaryEnergyTicksInPlace(): void {
    const corner = TERNARY_BASE_CORNERS[this.ternaryEdgeIndex];
    const posAttr = this.ternaryTickLine?.geometry.getAttribute('position') as
      | THREE.BufferAttribute
      | undefined;
    for (let i = 0; i < this.ternaryTickSprites.length; i += 1) {
      const { sprite, y } = this.ternaryTickSprites[i];
      sprite.position.set(corner[0] * 1.16, y, corner[2] * 1.16);
      if (posAttr && i * 2 + 1 < posAttr.count) {
        posAttr.setXYZ(i * 2, corner[0], y, corner[2]);
        posAttr.setXYZ(i * 2 + 1, corner[0] * 1.06, y, corner[2] * 1.06);
      }
    }
    if (posAttr) {
      posAttr.needsUpdate = true;
    }
  }

  private updateTernaryAxisAnchor(ctx: ThreeRenderContext): void {
    let leftmostIdx = 0;
    let leftmostX = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 3; i += 1) {
      const c = TERNARY_BASE_CORNERS[i];
      ctx.scratch.vec3A.set(c[0], TERNARY_PRISM_BASE_Y + TERNARY_PRISM_HEIGHT * 0.5, c[2]);
      ctx.scratch.vec3A.project(ctx.camera);
      if (ctx.scratch.vec3A.x < leftmostX) {
        leftmostX = ctx.scratch.vec3A.x;
        leftmostIdx = i;
      }
    }
    if (leftmostIdx !== this.ternaryEdgeIndex && this.currentData?.dimension === 3) {
      this.ternaryEdgeIndex = leftmostIdx;
      this.repositionTernaryEnergyTicksInPlace();
    }
  }

  private buildQuaternaryTetrahedronStructure(
    data: QuaternaryPhaseDiagramData,
    palette: ReturnType<typeof themeToThreePalette>,
  ): void {
    const corners = TETRAHEDRON_CORNERS.map((c) => new THREE.Vector3(c[0], c[1], c[2]));
    const segs: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      for (let j = i + 1; j < 4; j += 1) {
        segs.push(
          corners[i].x,
          corners[i].y,
          corners[i].z,
          corners[j].x,
          corners[j].y,
          corners[j].z,
        );
      }
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
    const mat = new THREE.LineDashedMaterial({
      color: palette.gridHex,
      dashSize: 0.09,
      gapSize: 0.06,
      transparent: true,
      opacity: 0.45,
    });
    const frame = new THREE.LineSegments(geom, mat);
    frame.computeLineDistances();
    this.contentGroup.add(frame);

    data.elements.forEach((symbol, i) => {
      const sprite = createLabelSprite(symbol, palette.ink, 42, 0.3);
      sprite.position.copy(corners[i]).multiplyScalar(1.19);
      this.contentGroup.add(sprite);
    });
  }

  private buildQuaternaryColoredHull(data: QuaternaryPhaseDiagramData): void {
    if (data.hullCells.length === 0 && (!data.boundaryFacets || data.boundaryFacets.length === 0)) {
      return;
    }

    const pointsById = new Map<string, MulticomponentPhasePoint>();
    for (const pt of data.points) {
      pointsById.set(pt.id, pt);
      if (pt.materialId) pointsById.set(pt.materialId, pt);
    }

    const elementColors = [0, 1, 2, 3].map((idx) => {
      const token = this.currentTheme.seriesPalette[idx];
      const fallback = QUATERNARY_FALLBACK_FACE_HEX[idx % QUATERNARY_FALLBACK_FACE_HEX.length];
      return token ? parseHexColorToNumber(token, fallback) : fallback;
    });

    const triBuckets: number[][] = [[], [], [], []];
    const edgeBuckets: number[][] = [[], [], [], []];
    const seenTriangles = new Set<string>();
    const seenEdges = new Set<string>();

    const pickDominantElement = (ids: readonly string[]): number => {
      const sums = [0, 0, 0, 0];
      for (const id of ids) {
        const pt = pointsById.get(id);
        if (!pt) continue;
        for (let k = 0; k < 4; k += 1) {
          sums[k] += pt.fractions[k] ?? 0;
        }
      }
      let best = 0;
      for (let k = 1; k < 4; k += 1) {
        if (sums[k] > sums[best]) best = k;
      }
      return best;
    };

    const pushTriangle = (id0: string, id1: string, id2: string, domIdx: number) => {
      const p0 = this.positionsById.get(id0);
      const p1 = this.positionsById.get(id1);
      const p2 = this.positionsById.get(id2);
      if (!p0 || !p1 || !p2) return;

      const triKey = [id0, id1, id2].sort().join('|');
      if (!seenTriangles.has(triKey)) {
        seenTriangles.add(triKey);
        triBuckets[domIdx].push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
      }

      const pairs: Array<[string, THREE.Vector3, string, THREE.Vector3]> = [
        [id0, p0, id1, p1],
        [id1, p1, id2, p2],
        [id2, p2, id0, p0],
      ];
      for (const [aId, aPos, bId, bPos] of pairs) {
        const edgeKey = aId < bId ? `${aId}|${bId}` : `${bId}|${aId}`;
        if (seenEdges.has(edgeKey)) continue;
        seenEdges.add(edgeKey);
        edgeBuckets[domIdx].push(aPos.x, aPos.y, aPos.z, bPos.x, bPos.y, bPos.z);
      }
    };

    for (const cell of data.hullCells) {
      if (cell.pointIds.length < 4) continue;
      const [a, b, c, d] = cell.pointIds;
      const domIdx = pickDominantElement([a, b, c, d]);
      pushTriangle(a, b, c, domIdx);
      pushTriangle(a, b, d, domIdx);
      pushTriangle(a, c, d, domIdx);
      pushTriangle(b, c, d, domIdx);
    }

    if (data.boundaryFacets) {
      for (const facet of data.boundaryFacets) {
        if (facet.pointIds.length < 3) continue;
        const [a, b, c] = facet.pointIds;
        const domIdx = pickDominantElement([a, b, c]);
        pushTriangle(a, b, c, domIdx);
      }
    }

    for (let idx = 0; idx < 4; idx += 1) {
      if (triBuckets[idx].length === 0 && edgeBuckets[idx].length === 0) continue;
      const colorHex = elementColors[idx];
      this.addHullGeometry(
        new Float32Array(triBuckets[idx]),
        new Float32Array(edgeBuckets[idx]),
        colorHex,
        colorHex,
        0.038,
        0.32,
      );
    }
  }

  private initInsetAxisTriad(): void {
    this.insetCamera.position.set(0, 0, 4);
    this.insetScene.add(this.insetTriad);

    const axes: Array<[string, number, THREE.Vector3]> = [
      ['x', 0xc63939, new THREE.Vector3(0.75, 0, 0)],
      ['y', 0x15803d, new THREE.Vector3(0, 0.75, 0)],
      ['z', 0x2563eb, new THREE.Vector3(0, 0, 0.75)],
    ];
    for (const [label, colorHex, dir] of axes) {
      const geom = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), dir]);
      const line = new THREE.Line(geom, new THREE.LineBasicMaterial({ color: colorHex }));
      const tip = createLabelSprite(label, `#${colorHex.toString(16).padStart(6, '0')}`, 28, 0.36);
      tip.position.copy(dir).multiplyScalar(1.22);
      this.insetTriad.add(line, tip);
    }
  }

  private syncSelectionRingPosition(triggerPulse: boolean): void {
    if (!this.selectedId) {
      this.selectionRing.visible = false;
      this.selectionPulsePending = false;
      this.selectionPulseStartMs = null;
      return;
    }
    const pos = this.positionsById.get(this.selectedId);
    const status = this.statusById.get(this.selectedId);
    if (!pos || !status || !this.visibleStatuses[status]) {
      this.selectionRing.visible = false;
      this.selectionPulsePending = false;
      return;
    }
    this.selectionRing.position.copy(pos);
    this.selectionRing.visible = true;
    if (triggerPulse) {
      // Defer capturing start time to handleBeforeRender so it uses ctx.elapsedMs time base
      this.selectionPulsePending = true;
      this.selectionPulseStartMs = null;
    }
  }

  private computeWorldScaleForPixels(
    pixels: number,
    worldPos: THREE.Vector3,
    ctx: ThreeRenderContext,
  ): number {
    const dist = ctx.camera.position.distanceTo(worldPos);
    const fovRad = (ctx.camera.fov * Math.PI) / 180;
    const worldHeight = 2 * Math.tan(fovRad / 2) * dist;
    return (pixels / Math.max(ctx.viewport.height, 1)) * worldHeight;
  }

  private pickPointAtClientCoords(
    clientX: number,
    clientY: number,
  ): MulticomponentPhasePoint | null {
    const rect = this.engine.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.engine.camera.updateMatrixWorld();
    this.contentGroup.updateMatrixWorld(true);

    this.ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.ndcPointer, this.engine.camera);
    const dist = this.engine.camera.position.distanceTo(
      this.engine.controls?.target ?? this.engine.scratch.vec3C.set(0, 0, 0),
    );
    const fovRad = (this.engine.camera.fov * Math.PI) / 180;
    const worldPerPx = (2 * Math.tan(fovRad / 2) * dist) / Math.max(rect.height, 1);
    this.raycaster.params.Points.threshold = PICK_RADIUS_PX * worldPerPx;

    // Pick the frontmost point closest to the camera across all visible status batches
    // (preferring stable only when two points sit at essentially the same depth).
    let bestRecord: MulticomponentPhasePoint | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const batch of this.statusBatches) {
      if (!batch.pointsMesh.visible || batch.records.length === 0) continue;
      const hits = this.raycaster.intersectObject(batch.pointsMesh, false);
      if (hits.length > 0 && hits[0].index !== undefined) {
        const record = batch.records[hits[0].index];
        if (!record) continue;
        const statusBias = batch.status === 'stable' ? -0.05 : 0;
        const score = hits[0].distance + statusBias;
        if (score < bestScore) {
          bestScore = score;
          bestRecord = record;
        }
      }
    }
    return bestRecord;
  }

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    this.pointerDownState = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      dragged: false,
    };
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    if (event.button !== 0 || !this.pointerDownState) return;
    if (event.pointerId !== this.pointerDownState.pointerId) return;
    const dist = Math.hypot(
      event.clientX - this.pointerDownState.x,
      event.clientY - this.pointerDownState.y,
    );
    const wasDragged = this.pointerDownState.dragged || dist > 5;
    this.pointerDownState = null;
    if (wasDragged) return; // Drag orbit, not click

    const hit = this.pickPointAtClientCoords(event.clientX, event.clientY);
    if (!hit) {
      this.callbacks.onSelect?.(null);
      return;
    }
    const primaryId = hit.materialId ?? hit.id;
    const isAlreadySelected =
      this.selectedId !== null && (this.selectedId === primaryId || this.selectedId === hit.id);
    this.callbacks.onSelect?.(isAlreadySelected ? null : primaryId);
  };

  private readonly handlePointerCancel = (event: PointerEvent): void => {
    if (this.pointerDownState && event.pointerId === this.pointerDownState.pointerId) {
      this.pointerDownState = null;
    }
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (this.pointerDownState && event.pointerId === this.pointerDownState.pointerId) {
      const dist = Math.hypot(
        event.clientX - this.pointerDownState.x,
        event.clientY - this.pointerDownState.y,
      );
      if (dist > 5) {
        this.pointerDownState.dragged = true;
      }
    }

    this.pendingPointerEvent = event;
    if (this.pointerRafId !== null || typeof window === 'undefined') return;
    this.pointerRafId = window.requestAnimationFrame(() => {
      this.pointerRafId = null;
      const evt = this.pendingPointerEvent;
      this.pendingPointerEvent = null;
      if (!evt || this.isDisposed) return;

      const hit = this.pickPointAtClientCoords(evt.clientX, evt.clientY);
      this.engine.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      const nextId = hit ? (hit.materialId ?? hit.id) : null;

      if (hit) {
        const isSelectedHit =
          this.selectedId !== null && (this.selectedId === nextId || this.selectedId === hit.id);
        const shouldShowHoverRing = !isSelectedHit;
        const hoverChanged =
          nextId !== this.hoveredId || this.hoverRing.visible !== shouldShowHoverRing;
        if (hoverChanged) {
          if (shouldShowHoverRing) {
            const pos = this.positionsById.get(hit.id);
            if (pos) {
              this.hoverRing.position.copy(pos);
              this.hoverRing.visible = true;
            }
          } else {
            this.hoverRing.visible = false;
          }
          this.engine.requestRender();
          this.hoveredId = nextId;
        }
        this.callbacks.onHover?.({
          point: hit,
          clientX: evt.clientX,
          clientY: evt.clientY,
        });
      } else if (this.hoveredId !== null) {
        this.hoveredId = null;
        this.hoverRing.visible = false;
        this.engine.requestRender();
        this.callbacks.onHover?.(null);
      }
    });
  };

  private readonly handlePointerLeave = (): void => {
    this.cancelPendingPointerFrame();
    this.pointerDownState = null;
    this.engine.renderer.domElement.style.cursor = 'grab';
    if (this.hoveredId !== null) {
      this.hoveredId = null;
      this.hoverRing.visible = false;
      this.engine.requestRender();
      this.callbacks.onHover?.(null);
    }
  };

  private bindPointerEvents(): void {
    const el = this.engine.renderer.domElement;
    el.style.cursor = 'grab';
    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('pointerup', this.handlePointerUp);
    el.addEventListener('pointercancel', this.handlePointerCancel);
    el.addEventListener('pointermove', this.handlePointerMove);
    el.addEventListener('pointerleave', this.handlePointerLeave);
  }

  private unbindPointerEvents(): void {
    const el = this.engine.renderer.domElement;
    el.removeEventListener('pointerdown', this.handlePointerDown);
    el.removeEventListener('pointerup', this.handlePointerUp);
    el.removeEventListener('pointercancel', this.handlePointerCancel);
    el.removeEventListener('pointermove', this.handlePointerMove);
    el.removeEventListener('pointerleave', this.handlePointerLeave);
  }
}
