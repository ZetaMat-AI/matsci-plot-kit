import * as THREE from 'three';

export interface OrbitControlsLike {
  enableDamping: boolean;
  dampingFactor: number;
  enablePan: boolean;
  minDistance: number;
  maxDistance: number;
  target: THREE.Vector3;
  update: () => boolean | void;
  dispose: () => void;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export type OrbitControlsConstructor = new (
  camera: THREE.Camera,
  domElement: HTMLElement,
) => OrbitControlsLike;

const sharedResources = new WeakSet<object>();

export function markSharedThreeResource<T extends object>(resource: T): T {
  sharedResources.add(resource);
  return resource;
}

export function isSharedThreeResource(resource: object | null | undefined): boolean {
  return Boolean(resource && sharedResources.has(resource));
}

/**
 * Wide-version Three.js (>=0.152.0 <0.195.0) color space helper.
 */
export function applyRendererOutputColorSpace(renderer: THREE.WebGLRenderer): void {
  const target = renderer as THREE.WebGLRenderer & {
    outputColorSpace?: string;
    outputEncoding?: number;
  };
  const threeRecord = THREE as unknown as Record<string, unknown>;
  const srgbSpace = threeRecord['SRGBColorSpace'];
  if (typeof srgbSpace === 'string' && 'outputColorSpace' in target) {
    target.outputColorSpace = srgbSpace;
    return;
  }
  const srgbEncoding = threeRecord['sRGBEncoding'];
  if (typeof srgbEncoding === 'number' && 'outputEncoding' in target) {
    target.outputEncoding = srgbEncoding;
  }
}

/**
 * Loads OrbitControls from `three/examples/jsm/` (supported across Three.js r152-r195+).
 */
export async function loadOrbitControls(): Promise<OrbitControlsConstructor> {
  const mod = await import('three/examples/jsm/controls/OrbitControls.js');
  return mod.OrbitControls as unknown as OrbitControlsConstructor;
}

const MATERIAL_TEXTURE_SLOTS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'displacementMap',
  'emissiveMap',
  'envMap',
  'lightMap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
  'specularMap',
] as const;

export function disposeThreeMaterial(material: THREE.Material): void {
  if (isSharedThreeResource(material)) return;
  const record = material as unknown as Record<string, unknown>;
  for (const slot of MATERIAL_TEXTURE_SLOTS) {
    const tex = record[slot];
    if (tex && typeof tex === 'object' && typeof (tex as THREE.Texture).dispose === 'function') {
      if (!isSharedThreeResource(tex)) {
        (tex as THREE.Texture).dispose();
      }
    }
  }
  material.dispose();
}

export function disposeThreeHierarchy(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const meshLike = obj as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (meshLike.geometry && !isSharedThreeResource(meshLike.geometry)) {
      meshLike.geometry.dispose();
    }
    if (meshLike.material) {
      if (Array.isArray(meshLike.material)) {
        for (const mat of meshLike.material) {
          disposeThreeMaterial(mat);
        }
      } else {
        disposeThreeMaterial(meshLike.material);
      }
    }
  });
  root.clear();
}

export function disposeThreeRenderer(renderer: THREE.WebGLRenderer, forceContextLoss = true): void {
  renderer.dispose();
  if (forceContextLoss && typeof renderer.forceContextLoss === 'function') {
    renderer.forceContextLoss();
  }
}
