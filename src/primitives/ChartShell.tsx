import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import { clsx } from 'clsx';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useMatsciViz } from '../provider/MatsciVizProvider';
import type { MatsciVizLocalOverrides } from '../provider/types';
import { themeToCssVariables } from '../theme/resolveTheme';
import { mergeChartIcons, type MatsciVizIcons } from './Icons';
import { ToolbarButton } from './ToolbarButton';

export interface ChartShellProps extends MatsciVizLocalOverrides {
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Strip outer header/footer chrome for seamless embedding inside composite layouts. */
  bare?: boolean;
  /** Opt into a bordered card container (flat borderless layout is the default). */
  bordered?: boolean;
  /** Show built-in interactive toolbar controls (reset / export / fullscreen). Defaults to true. */
  showControls?: boolean;
  /** Custom toolbar replacement; when provided, overrides built-in action buttons. */
  toolbarSlot?: ReactNode;
  /** Additional controls rendered alongside the built-in toolbar. */
  headerExtra?: ReactNode;
  /** Optional footer strip (e.g. interaction hints or summary stats). */
  footer?: ReactNode;
  /** Loading overlay indicator. */
  loading?: boolean;
  /** Explicit chart body height in px or CSS length. */
  height?: number | string;
  /** Optional icon overrides. */
  icons?: Partial<MatsciVizIcons>;
  onResetView?: () => void;
  onExportPng?: () => void;
  onExportSvg?: () => void;
  allowFullscreen?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function ChartShell({
  title,
  subtitle,
  bare = false,
  bordered = false,
  showControls = true,
  toolbarSlot,
  headerExtra,
  footer,
  loading = false,
  height,
  icons: iconOverrides,
  onResetView,
  onExportPng,
  onExportSvg,
  allowFullscreen = true,
  locale,
  theme,
  texts,
  plotly,
  className,
  style,
  children,
}: ChartShellProps) {
  const viz = useMatsciViz({ locale, theme, texts, plotly });
  const icons = useMemo(() => mergeChartIcons(iconOverrides), [iconOverrides]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => !prev);
  }, []);

  useEffect(() => {
    if (!isFullscreen || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  const hasBuiltinActions =
    showControls && Boolean(onResetView || onExportPng || onExportSvg || allowFullscreen);
  const showHeader = Boolean(title || subtitle || headerExtra || toolbarSlot || hasBuiltinActions);

  const rootStyle = useMemo<CSSProperties | undefined>(() => {
    const customVars = theme ? themeToCssVariables(viz.theme) : undefined;
    if (!customVars && !style) return undefined;
    return { ...customVars, ...style };
  }, [theme, viz.theme, style]);

  const bodyStyle = useMemo<CSSProperties | undefined>(() => {
    if (isFullscreen) {
      return { height: '100%' };
    }
    if (height === undefined) return undefined;
    return { height: typeof height === 'number' ? `${height}px` : height };
  }, [height, isFullscreen]);

  return (
    <div className={clsx('mvk-root', className)} style={rootStyle}>
      <section
        data-slot="chart-shell"
        data-bare={bare ? 'true' : undefined}
        data-bordered={bordered && !bare ? 'true' : undefined}
        data-fullscreen={isFullscreen ? 'true' : undefined}
      >
        {showHeader ? (
          <header data-slot="chart-header">
            <div data-slot="chart-title-group">
              {title ? <h3 data-slot="chart-title">{title}</h3> : null}
              {subtitle ? <p data-slot="chart-subtitle">{subtitle}</p> : null}
            </div>
            <BaseTooltip.Provider delay={180} timeout={0}>
              <div data-slot="chart-toolbar">
                {headerExtra}
                {toolbarSlot !== undefined ? (
                  toolbarSlot
                ) : hasBuiltinActions ? (
                  <>
                    {onResetView ? (
                      <ToolbarButton
                        icon={icons.resetView}
                        tooltip={viz.messages.common.resetView}
                        onClick={onResetView}
                      />
                    ) : null}
                    {onExportPng ? (
                      <ToolbarButton
                        icon={icons.download}
                        tooltip={viz.messages.common.exportPng}
                        onClick={onExportPng}
                      >
                        PNG
                      </ToolbarButton>
                    ) : null}
                    {onExportSvg ? (
                      <ToolbarButton
                        icon={icons.download}
                        tooltip={viz.messages.common.exportSvg}
                        onClick={onExportSvg}
                      >
                        SVG
                      </ToolbarButton>
                    ) : null}
                    {allowFullscreen ? (
                      <ToolbarButton
                        icon={isFullscreen ? icons.exitFullscreen : icons.fullscreen}
                        tooltip={
                          isFullscreen
                            ? viz.messages.common.exitFullscreen
                            : viz.messages.common.enterFullscreen
                        }
                        active={isFullscreen}
                        onClick={toggleFullscreen}
                      />
                    ) : null}
                  </>
                ) : null}
              </div>
            </BaseTooltip.Provider>
          </header>
        ) : null}

        <div data-slot="chart-body" style={bodyStyle}>
          {children}
          {loading ? (
            <output data-slot="loading-overlay" aria-live="polite">
              {viz.messages.common.loading}
            </output>
          ) : null}
        </div>

        {footer ? <footer data-slot="chart-footer">{footer}</footer> : null}
      </section>
    </div>
  );
}
