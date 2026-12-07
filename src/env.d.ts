/// <reference types="vite/client" />

declare const __STORYBOOK_BUILD_INFO__: {
  packageVersion: string;
  latestTag: string;
  commitSha: string;
  commitsAhead: number;
  isDirty: boolean;
  isExactRelease: boolean;
  isAheadOfLatest: boolean;
  repoUrl: string;
};

declare module 'plotly.js/lib/core' {
  const PlotlyCore: Record<string, unknown>;
  export default PlotlyCore;
}

declare module 'plotly.js/lib/scatter' {
  const scatter: unknown;
  export default scatter;
}

declare module 'plotly.js/lib/scattergl' {
  const scattergl: unknown;
  export default scattergl;
}

declare module 'plotly.js/lib/scatterpolar' {
  const scatterpolar: unknown;
  export default scatterpolar;
}

declare module 'plotly.js/lib/scatterternary' {
  const scatterternary: unknown;
  export default scatterternary;
}
