// @agent-extract-start:i18n-types
export type BuiltinLocale = 'en' | 'zh-CN';
export type MatsciPlotLocale = BuiltinLocale | (string & {});

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Record<string, unknown> ? DeepPartial<T[K]> : T[K];
};

export interface MatsciPlotMessages {
  common: {
    loading: string;
    noData: string;
    noDataDescription: string;
    renderError: string;
    resetView: string;
    exportPng: string;
    exportSvg: string;
    enterFullscreen: string;
    exitFullscreen: string;
    min: string;
    max: string;
    apply: string;
    cancel: string;
    zoomHint: string;
    orbitHint: string;
    defaultRange: string;
    fullRange: string;
  };
  electronic: {
    bandTitle: string;
    dosTitle: string;
    bandDosTitle: string;
    waveVector: string;
    energyAxis: string;
    densityAxis: string;
    energyRange: string;
    band: string;
    spinUp: string;
    spinDown: string;
    bandA: string;
    bandB: string;
    totalDos: string;
    fermiLevel: string;
    bandEdge: string;
    vbm: string;
    cbm: string;
  };
  phonon: {
    dispersionTitle: string;
    dosTitle: string;
    dispersionDosTitle: string;
    waveVector: string;
    frequencyAxis: string;
    densityAxis: string;
    frequencyRange: string;
    unitLabel: string;
    unitThz: string;
    unitCm1: string;
    totalDos: string;
  };
  mechanical: {
    groupTitle: string;
    youngsModulus: string;
    poissonsRatio: string;
    shearModulus: string;
    angleLabel: string;
    isotropic: string;
    positive: string;
    negativeAuxetic: string;
    minValue: string;
    maxValue: string;
  };
  optical: {
    groupTitle: string;
    absorptionTitle: string;
    anisotropyTitle: string;
    photonEnergyAxis: string;
    wavelengthAxis: string;
    absorptionAxis: string;
    anisotropyAxis: string;
    absorptionX: string;
    absorptionY: string;
    anisotropyRatio: string;
    horizontalAxis: string;
    energyRange: string;
    wavelengthRange: string;
  };
  phaseDiagram: {
    binaryTitle: string;
    ternary2dTitle: string;
    ternary3dTitle: string;
    quaternary3dTitle: string;
    compositionAxis: string;
    formationEnergyAxis: string;
    formationEnergyLabel: string;
    energyAboveHullLabel: string;
    energyUnit: string;
    stableStructures: string;
    metastableStructures: string;
    otherStructures: string;
    metastableThresholdLabel: string;
    metastableThresholdUnit: string;
    editThreshold: string;
    viewMode: string;
    threeDimensionalView: string;
    flatView: string;
  };
}

export type MatsciPlotMessagesOverride = DeepPartial<MatsciPlotMessages>;
// @agent-extract-end:i18n-types
