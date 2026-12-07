export type { OrbitControlsConstructor, OrbitControlsLike } from './threeCompat';
export {
  applyRendererOutputColorSpace,
  disposeThreeHierarchy,
  disposeThreeMaterial,
  disposeThreeRenderer,
  isSharedThreeResource,
  loadOrbitControls,
  markSharedThreeResource,
} from './threeCompat';

export type {
  ThreeCapturePngOptions,
  ThreeRenderContext,
  ThreeSceneEngineOptions,
  ThreeScratchBuffers,
  ThreeViewportSize,
} from './ThreeSceneEngine';
export { ThreeSceneEngine } from './ThreeSceneEngine';

export type { ThreeHostHandle, ThreeHostProps } from './ThreeHost';
export { ThreeHost } from './ThreeHost';
