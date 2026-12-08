import type { ReactNode } from 'react';

export interface MatsciPlotIcons {
  download: ReactNode;
  fullscreen: ReactNode;
  exitFullscreen: ReactNode;
  resetView: ReactNode;
  edit: ReactNode;
  check: ReactNode;
  close: ReactNode;
}

const iconProps = {
  width: 15,
  height: 15,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
};

export const DownloadIcon = () => (
  <svg {...iconProps}>
    <path d="M12 3v12" />
    <path d="m7 10 5 5 5-5" />
    <path d="M5 20h14" />
  </svg>
);

export const FullscreenIcon = () => (
  <svg {...iconProps}>
    <path d="M15 3h6v6" />
    <path d="m21 3-7 7" />
    <path d="M9 21H3v-6" />
    <path d="m3 21 7-7" />
  </svg>
);

export const ExitFullscreenIcon = () => (
  <svg {...iconProps}>
    <path d="M4 14h6v6" />
    <path d="m10 14-7 7" />
    <path d="M20 10h-6V4" />
    <path d="m14 10 7-7" />
  </svg>
);

export const ResetViewIcon = () => (
  <svg {...iconProps}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

export const EditIcon = () => (
  <svg {...iconProps}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

export const CheckIcon = () => (
  <svg {...iconProps}>
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

export const CloseIcon = () => (
  <svg {...iconProps}>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

export const DEFAULT_CHART_ICONS: MatsciPlotIcons = {
  download: <DownloadIcon />,
  fullscreen: <FullscreenIcon />,
  exitFullscreen: <ExitFullscreenIcon />,
  resetView: <ResetViewIcon />,
  edit: <EditIcon />,
  check: <CheckIcon />,
  close: <CloseIcon />,
};

export function mergeChartIcons(overrides?: Partial<MatsciPlotIcons>): MatsciPlotIcons {
  if (!overrides) return DEFAULT_CHART_ICONS;
  return { ...DEFAULT_CHART_ICONS, ...overrides };
}
