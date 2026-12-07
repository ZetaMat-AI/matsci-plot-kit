export * from './schemas';
export * from './theme';
export * from './i18n';
export {
  batchLineSeriesWithNullGaps,
  computeFiniteBounds,
  DEFAULT_WEBGL_POINT_THRESHOLD,
  loadPlotlyRuntime,
  shouldUseScatterGl,
  triggerDataUrlDownload,
} from './core/plotly/plotlyLoader';
export type {
  PlotlyConfig,
  PlotlyExportOptions,
  PlotlyHostHandle,
  PlotlyLayout,
  PlotlyTrace,
  PlotlyTraceModule,
} from './core/plotly/types';
export type { PlotlyRuntimeLike } from './provider/types';
export {
  applyRendererOutputColorSpace,
  disposeThreeHierarchy,
  disposeThreeMaterial,
  disposeThreeRenderer,
  isSharedThreeResource,
  loadOrbitControls,
  markSharedThreeResource,
} from './core/three/threeCompat';
export { ThreeSceneEngine } from './core/three/ThreeSceneEngine';
export type {
  ThreeCapturePngOptions,
  ThreeRenderContext,
  ThreeSceneEngineOptions,
  ThreeScratchBuffers,
  ThreeViewportSize,
} from './core/three/ThreeSceneEngine';
